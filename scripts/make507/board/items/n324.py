# 324 가위 모양 평행자 — 출력만으로 만들기
# 긴 자 두 개(A, A)를 한가운데에서 핀으로 엇갈린 팔 둘로 이음. 팔의 한 끝은 자에 꼬치 핀으로 돌기만 하고, 다른 끝의 한 몸 핀은 다른 자의 홈 속을 미끄러짐.
# 두 팔의 길이가 같고 서로를 반으로 나누므로 네 끝은 늘 직사각형 → 두 자는 평행하고 양 끝도 나란함.
# 원본: src/mm507/models/m324.ts, 키트 src/mm507/kit/k324.ts, 설계표 docs/mm507-sheets/324.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽(뒤판의 위), z 위(뒤판 앞면 = 0, 뒤판은 z -6~0). h = 두 자 가운데 줄 사이.
import itertools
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

NO = 324
NAME = "가위 모양 평행자"
MODEL = "m324"

# ═════════════════ 원본 값(kit/k324.ts K324, 모델 단위) ═════════════════
M_L, M_LEN, M_HMIN, M_HMAX = 1.70, 2.0, 0.28, 0.64

# ═════════════════ 크기와 자리 ═════════════════
L = 150.0                                             # 팔의 핀 사이
H_MIN, H_MAX = 40.0, 90.0                             # 두 자 가운데 줄 사이의 양 끝(가까운 끝은 자 A 의 윗 가장자리, 먼 끝은 첫째 막대)
H_MID, H_NEAR = 70.0, 50.0                            # 둘째, 셋째 막대 자리
YLO = 14.0                                            # 자 A 의 아래 가장자리(아래 꼬치 줄까지 넓힘)
XP = 75.0                                             # 꼬치 핀(두 자 같은 x)
RX = 90.0                                             # 자의 반 길이
RW, RT = 18.0, 10.0                                   # 자 폭, 두께
YA = 35.9                                             # 붙박이 자 A 의 가운데 줄
ARM_W, ARM_T = 17.0, 4.0                              # 폭은 손잡이를 옆으로 밀 때의 굽힘으로 정함
Z1 = (RT, RT + ARM_T)                                 # 팔 1(아래 층)
Z2 = (RT + ARM_T, RT + 2 * ARM_T)                     # 팔 2(위 층)
PIN = 6.0                                             # 홈 속 한 몸 핀 지름
PLAY_SLOT = 0.2                                       # 홈과 핀 틈(한쪽)
SW = PIN + 2 * PLAY_SLOT                              # 홈 폭
SLOT_Z = 4.0                                          # 홈 바닥 높이
PIN_Z = 5.0                                           # 핀 끝 높이
BOSS = 10.0                                           # 팔 2 의 핀 위 턱 지름(자 A 윗면에 얹힘)
SINK = 2.0                                            # 핀 꼬치가 박히는 막힌 구멍의 바닥 높이
KX, KD = 0.0, 11.0                                    # 손잡이 자리: 자 B 의 윗 가장자리에서 내민 귀 위(팔은 자 B 의 가운데 줄 아래로만 지나감)
TAB = 9.0                                             # 손잡이 귀의 반 폭
NOTCH, BEND = TAB + 0.4, 6.0                          # 막대가 귀를 비켜 가는 ㄷ자: 안쪽 반 폭, 테의 폭
KNOB_R, KNOB_TOP = 7.0, 52.0                         # 손가락(끝에서 15 mm)이 꼬치·고리 위로 지남

A_LOW = ("C1", "D1", "E1", "Q1", "R1", "S1")            # 자 A 를 뒤판에 붙드는 꼬치: 아래 줄
A_HIGH = ("C5", "E5", "F5", "P5", "Q5", "S5")           # 위 줄
A_HOLES = A_LOW + A_HIGH
SK_A = 15                                             # 뒤판 6 + 자 속 9(자 윗면 아래 1)
SK_P1, SK_C, SK_P2 = 15, 15, 20
Z_P1 = (SINK, SINK + SK_P1)
Z_C = (RT, RT + SK_C)                                 # 가운데 핀: 팔 1 에 꼭 끼워 밑면을 맞춤(밑에 고리 없음. 자 A 의 윗면이 바로 아래를 지남)
Z_P2 = (SINK, SINK + SK_P2)

SKEWERS = [dict(len=15, count=len(A_HOLES) + 2, use="자 A 붙들기 12개 + 자 A 의 핀 1개 + 가운데 핀 1개", at=list(A_HOLES)),
           dict(len=20, count=1, use="자 B 의 핀", at=[])]
RINGS = {2: 3, 4: 1}
BUY = []

# 평행선 막대
STRIP_W, STRIP_T = 9.6, 3.0
PIN_D = round(K.SKEWER_D - 0.4, 3)
PIN_L = 5.0
STRIP_GAP = 0.3
STRIP_HOLES = (("C13", "G13", "S13"), ("C11", "G11", "S11"), ("C9", "G9", "S9"))
STRIP_H = (H_MAX, H_MID, H_NEAR)
STRIP_END = 6.0


# ═════════════════ 자세 ═════════════════
def lx(h):
    return math.sqrt(L * L - h * h)


def pts(h):
    """핀 다섯의 평면 자리"""
    xs = XP - lx(h)
    return dict(P1=(XP, YA), P2=(XP, YA + h), S1=(xs, YA + h), S2=(xs, YA), C=((XP + xs) / 2, YA + h / 2))


def ang(h):
    """팔 1(S1→P1), 팔 2(S2→P2)의 각(도)"""
    a = math.degrees(math.atan2(h, lx(h)))
    return -a, a


XS0, XS1 = XP - lx(H_MIN - 1.0), XP - lx(H_MAX + 1.0)   # 홈의 양 끝(턱·막대가 먼저 막도록 1 mm 더)


# ═════════════════ 평면 윤곽 ═════════════════
def ruler_plan(y):
    """자 B: 긴 자와 윗 가장자리의 손잡이 귀"""
    body = box(-RX, y - RW / 2, RX, y + RW / 2).buffer(-2.0).buffer(2.0, 16)
    return unary_union([body, box(KX - TAB, y, KX + TAB, y + KD + TAB).buffer(-2.0).buffer(2.0, 16), box(KX - TAB, y, KX + TAB, y + RW / 2)])


def a_plan():
    """자 A: 넓은 자. 윗 가장자리 전체에 자 B 가 닿아 멈춤(팔이 엇갈려 지나는 모서리가 없음)"""
    return box(-RX, YLO, RX, YA + H_MIN - RW / 2).buffer(-2.0).buffer(2.0, 16)


def slot_plan(y):
    return LineString([(XS0, y), (XS1, y)]).buffer(SW / 2, 32)


def letter(x, y, ch="A"):
    return SF.text_shape(ch, 9.0, x, y - 4.5, anchor="middle", stroke=1.8)


LET_A, LET_B = (25.0, YA, "A"), (-82.0, YA, "B")                # 글자 자리(자 B 는 h = 0 기준)


def arm_local():
    """팔 윤곽(제 좌표: S 끝이 (0,0), P 끝이 (L,0))"""
    return K.stadium((0.0, 0.0), (L, 0.0), ARM_W)


def place(g, h, which):
    """제 좌표(S 끝 원점)의 팔 윤곽을 h 자세로"""
    a1, a2 = ang(h)
    p = pts(h)
    s, a = (p["S1"], a1) if which == 1 else (p["S2"], a2)
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *s)


def arm_plan(which, h):
    return place(arm_local(), h, which)


def strip_plan(k):
    """평행선 막대: 가운데는 자 B 의 손잡이 귀를 비켜 가는 ㄷ자"""
    a, b = K.hole(STRIP_HOLES[k][0]), K.hole(STRIP_HOLES[k][-1])
    y0 = a[1] - STRIP_W / 2
    top = y0 + KD + TAB - RW / 2 + 0.4                 # 귀 끝보다 0.4 위
    bar = box(a[0] - STRIP_END, y0, b[0] + STRIP_END, a[1] + STRIP_W / 2)
    hoop = box(KX - NOTCH - BEND, y0, KX + NOTCH + BEND, top + BEND)
    return unary_union([bar, hoop]).difference(box(KX - NOTCH, y0 - 1.0, KX + NOTCH, top))


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(z1 - z0, d / 2, d / 2, 48).translate((x, y, z0))


def knob_solid(x, y):
    prof = [(0.0, RT - 0.5), (KNOB_R + 1.5, RT - 0.5), (KNOB_R + 1.5, RT), (KNOB_R, RT + 1.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return K.CM.cross_section(Polygon(prof)).revolve(64).translate((x, y, 0.0))


def ruler_common(plan, y, let):
    m = K.prism(plan, 0.0, RT)
    m = m - K.prism(slot_plan(y), SLOT_Z, RT + 1.0)
    m = m - K.prism(K.fit_hole(XP, y), SINK, RT + 1.0)
    return m - K.prism(letter(*let), RT - 0.8, RT + 1.0)


@lru_cache(None)
def fix_solid():
    m = ruler_common(a_plan(), YA, LET_A)
    return m - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in A_HOLES]), -1.0, RT + 1.0)


@lru_cache(None)
def move0():
    """자 B(가운데 줄이 자 A 자리, h = 0)"""
    return ruler_common(ruler_plan(YA), YA, LET_B) + knob_solid(KX, YA + KD)


def move_solid(h):
    return move0().translate((0.0, h, 0.0))


def slot_pin(z_top):
    """홈 속 핀(끝을 조금 모따기). 제 좌표 (0,0)"""
    r = PIN / 2
    tip = mf.Manifold.cylinder(0.6, r - 0.6, r, 48).translate((0.0, 0.0, PIN_Z))
    return tip + cyl(PIN, PIN_Z + 0.6, z_top)


@lru_cache(None)
def arm_base(which):
    """팔의 제 좌표 입체(S 끝 원점, +x 가 P 끝). 높이는 조립한 그대로"""
    z0, z1 = Z1 if which == 1 else Z2
    m = K.prism(arm_local(), z0, z1)
    mid = K.fit_hole(L / 2, 0.0) if which == 1 else K.turn_hole(L / 2, 0.0)
    m = m - K.prism(unary_union([mid, K.turn_hole(L, 0.0)]), z0 - 1.0, z1 + 1.0)
    if which == 2:
        m = m + cyl(BOSS, RT, z0 + 0.5)
    m = m + slot_pin((z0 if which == 1 else RT) + 0.5)
    return m


def arm_solid(which, h):
    p = pts(h)["S1" if which == 1 else "S2"]
    return arm_base(which).rotate((0.0, 0.0, ang(h)[which - 1])).translate((p[0], p[1], 0.0))


def strip_solid_raw(k):
    m = K.prism(strip_plan(k).buffer(-1.5).buffer(1.5), 0.0, STRIP_T)
    for h in STRIP_HOLES[k]:
        c = K.hole(h)
        m = m + cyl(PIN_D, -(PIN_L - 0.7), 0.0, *c)
        m = m + mf.Manifold.cylinder(0.7, PIN_D / 2 - 0.6, PIN_D / 2, 48).translate((c[0], c[1], -PIN_L))
    return m


strip_solid = lru_cache(None)(strip_solid_raw)


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(x, y, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, x, y)


def a_stick(h):
    return stick(*K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_A)


def ring_at(t, x, y, z):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 64).difference(Point(x, y).buffer(K.RING_D / 2, 64)), z, z + t)


def hardware(h):
    """h 자세의 꼬치·고리(자 A 를 붙드는 것 빼고)"""
    p = pts(h)
    return {"P1 꼬치": stick(*p["P1"], *Z_P1), "가운데 꼬치": stick(*p["C"], *Z_C), "P2 꼬치": stick(*p["P2"], *Z_P2),
            "P1 고리": ring_at(2.0, *p["P1"], Z1[1]), "가운데 위 고리": ring_at(2.0, *p["C"], Z2[1]),
            "P2 아래 고리": ring_at(4.0, *p["P2"], RT), "P2 위 고리": ring_at(2.0, *p["P2"], Z2[1])}


def statics():
    return {"뒤판": board_solid(), "자 A": fix_solid(), **{f"꼬치 {h}": a_stick(h) for h in A_HOLES}}


def movers(h):
    return {"자 B": move_solid(h), "팔 1": arm_solid(1, h), "팔 2": arm_solid(2, h), **hardware(h)}


# ═════════════════ 셈: 힘·잠김·평행 ═════════════════
B_DRAG = 0.15                                          # 자 B 밑과 책상(뒤판)의 마찰로 버티는 힘 N(자 B 약 40 g, 마찰 0.4)


def forces(h, mu, s, tilt=0.0, kx=KX, load=1.0):
    """자 B 를 밀(s = -1)거나 당길(s = +1) 때의 정역학. 홈 두 곳의 마찰 mu, 손잡이를 tilt 도 비스듬히. 자 B 에 짐 load N.
    돌려줌 None(잠김) 또는 (손 힘, 핀마다의 힘 dict). 꼬치 둘레의 마찰은 뺌"""
    p = {k: np.array([x, y - YA]) for k, (x, y) in pts(h).items()}
    kp = np.array([kx, h + KD])
    tn = math.tan(math.radians(tilt))
    R = load + B_DRAG
    best = None
    for s1, s2 in itertools.product((1, -1), repeat=2):
        # 미지수: B 가 받는 P2 (px,py), 팔1 홈 핀의 법선 m1, 팔2 의 m2, 가운데에서 팔1 이 받는 (cx,cy), P1 (qx,qy), 손 힘 F
        M, rhs = np.zeros((9, 9)), np.zeros(9)

        def add(row, at, fx=None, fy=None):
            """row..row+2 (x, y, 모멘트)에 점 at 의 힘(미지수 계수 dict)을 더함"""
            for comp, sgn in ((fx, 0), (fy, 1)):
                for i, c in (comp or {}).items():
                    M[row + sgn, i] += c
                    M[row + 2, i] += (-at[1] * c if sgn == 0 else at[0] * c)
        PX, PY, M1, M2, CX, CY, QX, QY, F = range(9)
        t1 = -mu * s * s1                               # 핀이 받는 마찰 x = t1 * m1
        t2 = -mu * s * s2
        # 자 B
        add(0, p["P2"], {PX: 1}, {PY: 1})
        add(0, p["S1"], {M1: -t1}, {M1: -1})
        add(0, kp, {F: tn}, {F: s})
        rhs[1] += s * R
        # 팔 1
        add(3, p["S1"], {M1: t1}, {M1: 1})
        add(3, p["C"], {CX: 1}, {CY: 1})
        add(3, p["P1"], {QX: 1}, {QY: 1})
        # 팔 2
        add(6, p["P2"], {PX: -1}, {PY: -1})
        add(6, p["C"], {CX: -1}, {CY: -1})
        add(6, p["S2"], {M2: t2}, {M2: 1})
        try:
            v = np.linalg.solve(M, rhs)
        except np.linalg.LinAlgError:
            continue
        if s1 * v[M1] < -1e-9 or s2 * v[M2] < -1e-9 or v[F] < -1e-9 or v[F] > 200.0:
            continue
        if best is None or v[F] < best[0]:
            fs = {"S1": math.hypot(v[M1] * t1, v[M1]), "S2": math.hypot(v[M2] * t2, v[M2]), "P2": math.hypot(v[PX], v[PY]),
                  "C": math.hypot(v[CX], v[CY]), "P1": math.hypot(v[QX], v[QY])}
            best = (float(v[F]), fs)
    return best


TILTS = (-15.0, 0.0, 15.0)


def lock_mu(h, s):
    """세 방향 모두에서 잠기지 않는 가장 큰 마찰(0.02 걸음, 2 까지)"""
    for i in range(1, 101):
        mu = 0.02 * i
        if any(forces(h, mu, s, t, load=0.0) is None for t in TILTS):
            return mu - 0.02
    return 2.0


HS = tuple(float(v) for v in np.linspace(H_MIN, H_MAX, 7))


def lock_table():
    return {"자 B": {f"{'벌릴' if s > 0 else '좁힐'} 때 사이 {h:g} mm": lock_mu(h, s) for h in (H_MIN, H_MID, H_MAX) for s in (1, -1)}}


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        q = {}
        for h, s, t in itertools.product(HS, (1, -1), TILTS):
            r = forces(h, mu, s, t)
            k = f"{'벌릴' if s > 0 else '좁힐'} 때 {t:g}도"
            q[k] = max(q.get(k, 0.0), r[0] if r else 999.0)
        out[mu] = q
    return {"자 B": out}


def side_push(h, F=X.HOLD, kx=KX):
    """손잡이를 옆(x)으로 F 로 밀 때(자 B 는 x 로 못 감, y 는 손이 받침): 핀마다의 힘 N 과 팔의 가운데 굽힘 N mm. 마찰 0"""
    p = {k: np.array([x, y - YA]) for k, (x, y) in pts(h).items()}
    kp = np.array([kx, h + KD])
    PX, PY, M1, M2, CX, CY, QX, QY, FY = range(9)
    M, rhs = np.zeros((9, 9)), np.zeros(9)

    def add(row, at, fx=None, fy=None):
        for i, c in (fx or {}).items():
            M[row, i] += c
            M[row + 2, i] += -at[1] * c
        for i, c in (fy or {}).items():
            M[row + 1, i] += c
            M[row + 2, i] += at[0] * c
    add(0, p["P2"], {PX: 1}, {PY: 1})
    add(0, p["S1"], None, {M1: -1})
    add(0, kp, None, {FY: 1})
    rhs[0] -= F
    rhs[2] -= -kp[1] * F
    add(3, p["S1"], None, {M1: 1})
    add(3, p["C"], {CX: 1}, {CY: 1})
    add(3, p["P1"], {QX: 1}, {QY: 1})
    add(6, p["P2"], {PX: -1}, {PY: -1})
    add(6, p["C"], {CX: -1}, {CY: -1})
    add(6, p["S2"], None, {M2: 1})
    v = np.linalg.solve(M, rhs)
    arm = 0.0
    for end, f in (("S1", np.array([0.0, v[M1]])), ("S2", np.array([0.0, v[M2]]))):
        u = (p["C"] - p[end]) / (L / 2)
        arm = max(arm, abs(u[0] * f[1] - u[1] * f[0]) * L / 2)
    return {"홈": max(abs(v[M1]), abs(v[M2])), "P2": math.hypot(v[PX], v[PY]), "P1": math.hypot(v[QX], v[QY]), "C": math.hypot(v[CX], v[CY]), "팔": arm}


def parallel_err(h):
    """모든 틈이 한쪽으로 쏠릴 때 자 B 의 최대 기울기(도)와 자 끝(180 mm)의 어긋남(mm), 끝의 좌우 어긋남(mm)"""
    cj = (K.TURN_D - K.SKEWER_D) / 2                   # 꼬치 둘레 틈
    dirs = [np.array([math.cos(a), math.sin(a)]) for a in np.arange(8) * math.pi / 4]
    p = pts(h)
    p1, c0 = np.array(p["P1"]), np.array(p["C"])
    worst_a, worst_x = 0.0, 0.0
    # 팔 1: 길이 L/2 로 P1(틈)과 C. 사람이 정하는 것은 팔 1 의 각(= h)
    th1 = math.atan2(h, lx(h))
    for e1, ec, e2 in itertools.product(dirs, dirs, dirs):
        c = p1 + cj * e1 + (L / 2) * np.array([-math.cos(th1), math.sin(th1)])
        for n2, n1 in itertools.product((-PLAY_SLOT, PLAY_SLOT), repeat=2):
            c2 = c + cj * ec
            sn = (c2[1] - (YA + n2)) / (L / 2)
            th2 = math.asin(sn)
            p2 = c2 + (L / 2) * np.array([math.cos(th2), sn]) + cj * e2
            s1 = c - (L / 2) * np.array([math.cos(th1), -math.sin(th1)])
            d = s1 - p2                                  # 자 B 의 핀 P2 에서 홈 속 핀 S1 로
            phi = math.atan2(d[1], d[0]) + math.asin(n1 / float(np.linalg.norm(d)))
            a = math.degrees(phi) % 360.0 - 180.0                 # 팔이 -x 쪽이라 180도가 곧음
            worst_a = max(worst_a, abs(a))
            worst_x = max(worst_x, abs(p2[0] - XP))
    return worst_a, 2 * RX * math.tan(math.radians(worst_a)), worst_x


def rect_err(h):
    """틈 0 일 때: 두 팔의 핀 사이 길이, 가운데, 두 자의 평행과 끝 맞춤의 어긋남"""
    out = []
    for w, a, b in ((1, "S1", "P1"), (2, "S2", "P2")):
        g = arm_solid(w, h)
        p = pts(h)
        out.append(abs(math.dist(p[a], p[b]) - L))
        out.append(math.dist(((p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2), p["C"]))
        # 입체의 팔에 뚫린 구멍이 실제로 그 자리에 있는가(그 자리의 꼬치와 안 겹침)
        out.append(float((g ^ stick(*p["C"], -10.0, 40.0)).volume()) if w == 2 else 0.0)
    bb, fb = move_solid(h).bounding_box(), fix_solid().bounding_box()
    out += [abs(bb[0] - fb[0]), abs(bb[3] - fb[3]), abs(bb[1] - (YA + h - RW / 2))]           # 자 B 의 아래 가장자리가 자 A 의 핀 줄에서 h 만큼 감
    return max(out)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    return {"자 A": ("fix", fat(a_plan()), RT), "자 B": ("b", fat(ruler_plan(YA)), RT), "손잡이": ("b", fat(Point(KX, YA + KD).buffer(KNOB_R, 32)), KNOB_TOP),
            "팔 1": ("a1", fat(arm_local()), Z1[1]), "팔 2": ("a2", fat(arm_local()), Z2[1])}


def slide_path():
    def fn(t, e):
        p = pts(t)
        a1, a2 = ang(t)
        return {"b": (0.0, (0.0, t)), "a1": (a1, p["S1"]), "a2": (a2, p["S2"])}
    return X.Path("자 B 를 가까이 멀리", fn, H_MIN, H_MAX, "swing", hand=[("b", (KX, YA + KD))], same="팔의 길이와 꼬치 자리가 같아 뽑기 오차로 길이 안 바뀜")


def pinch_plays():
    g = 0.2
    return {w: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)] for w in ("b", "a1", "a2")}


# 핀 관절인 자 B 와 팔 2: 핀 둘레 반지름 PIN_R 에 붙는 손가락 자리만 뺌. 윤곽을 그냥 도려내면 자 B 가 둘로 갈라지며 없던 모서리가 생기므로,
# 손가락이 붙는 둘레는 온 윤곽으로 두고 핀 둘레의 자리를 빼며, 누르는 거리는 도려낸 윤곽으로 잼
PIN_R = 11.0
PINNED = {"팔 2": (L, 0.0), "자 B": (XP, YA)}           # 제 좌표의 핀 자리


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
            P, N = self.rim(h, finger[1])
            far = np.hypot(*(P - np.array(self.pin)).T) >= PIN_R
            self._rim[k] = far & (self.dist(P + finger[0] / 2 * N) >= finger[0] / 2 - 0.3)
        return self._rim[k]


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, H_MIN), H_MAX)).values()]


@lru_cache(None)
def nip():
    skip = {frozenset(PINNED): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)"}
    return X.Pinch(pinch_bodies, [slide_path()], plays=pinch_plays(), skip=skip, rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def pin_pinch():
    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: all_[n] for n in PINNED}
    plays = {g: v for g, v in pinch_plays().items() if g in ("b", "a2")}
    P = X.Pinch(bodies, [slide_path()], plays=plays, rules=True, confirm=X.no_finger(pinch_solids))
    for e in P.errors:
        for nm, pin in PINNED.items():
            P._S[nm, e] = PinShape(P.body(e)[nm][1], pin)
    return P


def v_gap():
    """팔과 손잡이의 가장 가까운 거리"""
    knob = 99.0
    for h in np.linspace(H_MIN, H_MAX, 61):
        k = Point(KX, YA + h + KD).buffer(KNOB_R, 32)
        knob = min(knob, k.distance(arm_plan(1, h)), k.distance(arm_plan(2, h)))
    return knob


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = "15 mm 14개, 20 mm 1개"
GUIDE = dict(
    principle="길이가 같은 두 팔을 가위처럼 한가운데에서 핀으로 엇갈려 놓으면, 네 끝은 늘 직사각형의 네 꼭짓점이 돼요. "
              "그래서 팔의 끝을 하나씩 나눠 가진 두 자는 아무리 벌리거나 좁혀도 서로 평행하고, 왼쪽 끝과 오른쪽 끝도 나란해요. "
              "직사각형 모양이 바뀔 수 있게 팔의 한 끝씩은 자의 홈 속을 미끄러져요.",
    steps=[
        "지름 5 mm 대나무 꼬치를 15 mm 14개, 20 mm 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        "뒤판을 바닥판에서 빼서 평평한 책상에 눕혀요. 자 A(넓은 자)를 아래 줄 C1, D1, E1, Q1, R1, S1 과 윗줄 C5, E5, F5, P5, Q5, S5 구멍에 맞추고 15 mm 꼬치 12개를 꽂아요. 자 A 의 핀 구멍에도 15 mm 꼬치 1개를 바닥까지 꽂아요.",
        "자 B(손잡이 있는 것)를 자 A 너머에 나란히 놓아요. 자 B 의 핀 구멍에 20 mm 꼬치를 바닥까지 꽂고 4 mm 고리를 끼워요.",
        "팔 1(턱이 없는 팔)의 가운데 구멍에 15 mm 꼬치를 팔 밑면과 나란해지게 꽂아요. 팔 밑의 핀을 자 B 의 홈에 넣고, 끝 구멍을 자 A 의 꼬치에 끼워요.",
        "팔 2(핀에 둥근 턱이 있는 팔)의 핀을 자 A 의 홈에 넣고, 구멍 둘을 가운데 꼬치와 자 B 의 꼬치에 끼워요. 세 꼬치 위에 2 mm 고리를 하나씩 눌러 끼워요.",
        "손잡이로 자 B 를 멀리 보내고 첫째 막대(가운데가 ㄷ자로 솟은 것은 손잡이를 비켜 가요)를 C13, G13, S13 구멍에 꽂아 자 B 를 대요. 이 막대는 계속 꽂아 둬요. 자 B 를 가까이 당겨 둘째 막대를 C11, G11, S11 에 꽂고 자 B 를 살짝 대요.",
        "자 B 를 더 당겨 셋째 막대를 C9, G9, S9 구멍에 꽂고 대요. 세 자리에서 자 B 가 막대에 빈틈없이 닿는지, 두 자의 양 끝이 나란한지 봐요. 자 A 에 닿을 때까지도 당겨 봐요.",
    ],
    ask=["자 B 를 멀리 보낼 때 두 팔이 만드는 모양은 어떻게 바뀌나요? 홈 속의 핀은 어느 쪽으로 움직이나요?",
         "만약 두 팔의 길이가 서로 다르거나 가운데 핀이 팔의 한가운데에 있지 않으면, 두 자는 여전히 평행할까요?"],
    simplify=[
        "원본 그림의 크기를 약 1.8배(팔의 핀 사이 150 mm, 자 길이 180 mm)로 했어요. 팔과 자 길이의 비는 거의 같아요.",
        "두 자 사이를 원본보다 더 많이(가운데 줄 40 mm 에서 90 mm 까지) 벌려 가위처럼 접히는 모습이 잘 보이게 했어요. 그만큼 홈도 원본 설계보다 길게 팠어요.",
        "자 A 는 뒤판에서 뜯기지 않고 팔에 손가락이 끼지 않게 넓은 판 모양으로 하고 꼬치 12개로 붙들어요. 홈 끝의 핀이 부러지지 않게, 가장 가까이에서는 자 A 의 윗 가장자리에, 가장 멀리서는 첫째 막대에 자 B 가 닿아 멈춰요. 원본의 자 A 는 더 좁아요.",
        "박힌 핀 두 개와 가운데 핀은 꼬치로, 홈 속을 미끄러지는 핀 두 개는 팔과 한 몸으로 뽑아요. 자 A 는 손으로 누르는 대신 꼬치 열두 개로 뒤판에 붙들어요.",
        "종이에 긋는 선 대신 구멍에 꽂는 평행선 막대 셋을 놓아요. 자 B 에는 미는 손잡이를 팔이 지나지 않는 바깥쪽에 더하고, 막대는 손잡이를 비켜 가게 가운데를 ㄷ자로 했어요.",
    ],
    note="자 A, 자 B 는 눕힌 채 홈이 위로 가게 뽑아요(받침 없이). 팔 두 개는 뒤집어 핀이 위로 서게 뽑아요. 핀이 홈에서 뻑뻑하면 핀을 사포로 살살 다듬어요. 막대는 핀이 위로 서게 뽑아요.",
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
    dict(file="324-ruler-a.stl", label="자 A(홈·꼬치 구멍)", count=1, make=lambda: flat_print(fix_solid()), pose="눕힌 채 홈이 위로 가게 뽑아요"),
    dict(file="324-ruler-b.stl", label="자 B(홈·손잡이 한 몸)", count=1, make=lambda: flat_print(move0()), pose="눕힌 채 손잡이를 위로 뽑아요"),
    dict(file="324-arm-1.stl", label="팔 1(아래층, 핀 한 몸)", count=1, make=lambda: flat_print(arm_base(1).rotate((180.0, 0.0, 0.0))), pose="뒤집어 핀이 위로 서게 뽑아요"),
    dict(file="324-arm-2.stl", label="팔 2(위층, 턱과 핀 한 몸)", count=1, make=lambda: flat_print(arm_base(2).rotate((180.0, 0.0, 0.0))), pose="뒤집어 핀이 위로 서게 뽑아요"),
    dict(file="324-strip.stl", label="평행선 막대(핀 셋)", count=3, make=lambda: flat_print(strip_solid(0).rotate((180.0, 0.0, 0.0))), pose="핀이 위로 서게 눕혀 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    names = [*A_HOLES, *[h for p in STRIP_HOLES for h in p]]
    on = all(K.name_of(*K.hole(h)) == h for h in names)
    a_in = min(a_plan().exterior.distance(Point(*K.hole(h))) for h in A_HOLES) - K.FIT_D / 2
    free = min(slot_plan(YA).distance(Point(*K.hole(h))) for h in A_HOLES) - K.FIT_D / 2
    top = strip_plan(0).bounds[3]
    rows.add("자리: 자 A 꼬치와 막대 핀이 뒤판 구멍 위, 구멍 둘레 살, 모두 뒤판 안", on and a_in >= K.MIN_WALL and free >= K.MIN_WALL and top <= K.BOARD_Y[1] and YLO >= K.BOARD_Y[0] and RX <= K.BOARD_X[1],
             f"자 A 꼬치 {', '.join(A_HOLES)}. 구멍에서 자 가장자리까지 살 {a_in:.1f}, 홈까지 {free:.1f} mm. 막대 {', '.join('·'.join(h) for h in STRIP_HOLES)}, 가장 먼 막대 끝 {top:.1f} mm 로 뒤판 안")
    err = max(rect_err(h) for h in (H_MIN, H_NEAR, 60.0, H_MID, H_MAX))
    a1, a0 = math.degrees(math.asin(H_MAX / L)), math.degrees(math.asin(H_MIN / L))
    rows.add("요점: 두 팔은 길이가 같고 서로를 반으로 나눠 네 끝이 늘 직사각형, 두 자가 평행하고 양 끝이 나란함", err < 1e-3,
             f"다섯 자세에서 팔 길이, 가운데 자리, 자 B 의 평행 이동과 양 끝 어긋남 최대 {err:.5f} mm. 팔 핀 사이 {L:g} mm, 팔이 자와 이루는 각 {a0:.1f}도에서 {a1:.1f}도까지")
    travel = XS1 - XS0
    rows.add("원본 비율: 팔 길이와 자 길이의 비가 원본과 같고, 홈이 핀의 길을 다 담음", abs(2 * RX / L - M_LEN / M_L) < 0.05 and travel > 0 and XS0 - SW / 2 > -RX + 2.0,
             f"자 길이 나누기 팔 길이 {2 * RX / L:.2f}(원본 {M_LEN / M_L:.2f}). 자 사이 {H_MIN:g}에서 {H_MAX:g} mm(원본 비율로는 {M_HMIN / M_L * L:.0f}에서 {M_HMAX / M_L * L:.0f}), 홈 속 핀 {travel:.1f} mm 미끄러짐. 홈은 그 길보다 양 끝이 1 mm 씩 김")
    gaps = [strip_plan(k).bounds[1] - (YA + h + RW / 2) for k, h in enumerate(STRIP_H)]
    lug = (YA + H_MIN - RW / 2) - a_plan().bounds[3]
    rows.add("평행선 막대 셋이 자 B 의 세 자리와 맞음", max(gaps) - min(gaps) < 1e-6 and abs(lug) < 1e-6 and 0.1 <= gaps[0] <= 0.5 and abs((STRIP_H[0] - STRIP_H[1]) - (STRIP_H[1] - STRIP_H[2])) < 1e-9,
             f"자 사이 {', '.join(f'{h:g}' for h in STRIP_H)} mm 에서 막대와 자 틈 모두 {gaps[0]:.2f} mm. 자 A 의 윗 가장자리는 자 사이 {H_MIN:g} mm 에서 자 B 에 닿음")
    pe = [parallel_err(h) for h in (H_MIN, H_MID, H_MAX)]
    rows.add("헐거움이 모두 한쪽으로 쏠려도 두 자 끝의 벌어짐 차이 3 mm 아래", max(q[1] for q in pe) <= 3.0,
             "; ".join(f"자 사이 {h:g} mm 에서 기울기 {a:.2f}도, 180 mm 끝 차이 {d:.2f} mm, 옆 어긋남 {x:.2f} mm" for h, (a, d, x) in zip((H_MIN, H_MID, H_MAX), pe))
             + f". 꼬치 둘레 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f}, 홈 한쪽 {PLAY_SLOT:g} mm")
    v1, who1, n1 = X.overlap(statics(), movers, [round(float(v), 3) for v in np.linspace(H_MIN, H_MAX, 25)])
    v2, who2, n2 = 0.0, "", 0
    for k in range(3):
        st = dict(statics())
        st.update({f"막대 {i + 1}": strip_solid(i) for i in range(k + 1)})
        v, w, n = X.overlap(st, movers, [round(float(q), 3) for q in np.linspace(H_MIN, STRIP_H[k], 7)])
        n2 += n
        if v > v2:
            v2, who2 = v, w
    rows.add("입체 겹침 0(팔·자·핀·고리·막대, 가장 좁힘에서 벌림까지)", max(v1, v2) <= X.TOL_V, f"{n1 + n2}자세 겹침 최대 {max(v1, v2):.4f} 세제곱 mm{(' (' + (who1 if v1 > v2 else who2) + ')') if max(v1, v2) > 1e-6 else ''}")
    near = float((move_solid(H_MIN - 0.5) ^ fix_solid()).volume())
    far = float((move_solid(H_MAX + 1.0) ^ strip_solid(0)).volume())
    slot_in = min(float((arm_solid(1, h) ^ move_solid(h)).volume() + (arm_solid(2, h) ^ fix_solid()).volume()) for h in (H_MIN - 1.0, H_MAX + 1.0))
    rows.add("멈춤: 가까이는 자 A 의 윗 가장자리, 멀리는 첫째 막대가 홈 끝보다 먼저 막음", near > 1.0 and far > 1.0 and slot_in <= X.TOL_V,
             f"0.5 mm 더 당기면 자 A 에 막힌 부피 {near:.1f}, 1 mm 더 보내면 막대에 막힌 부피 {far:.1f} 세제곱 mm. 홈 끝은 1 mm 더 뒤에 있어 핀에는 멈추는 힘이 안 걸림")
    side_gap = (SW - PIN) / 2
    rows.add("스치는 짝의 옆 틈: 홈과 핀, 꼬치와 팔, 막대 핀과 뒤판", side_gap >= 0.2 - 1e-9 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9 and (K.FIT_D - PIN_D) / 2 >= 0.2,
             f"홈 폭 {SW:g}에 핀 {PIN:g}(한쪽 {side_gap:.2f}), 도는 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f}, 막대 핀 한쪽 {(K.FIT_D - PIN_D) / 2:.2f} mm. 홈과 핀이 뻑뻑하게 뽑히면 핀을 다듬어야 함")
    pj = "pin_pinch().run(0, 1)"
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 두 자, 손잡이, 팔(위아래 층도 모두)")
    rows.pinch(pin_pinch().merge([J[pj]]), f"손가락 끼임, 자 B 의 핀으로 이어진 팔 2와 자 B(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    gap_k = v_gap()
    rows.add("손가락: 손잡이가 팔과 떨어짐(자 B 가 자 A 에 닿아 멈출 때의 누름은 위 끼임 셈에 듦)", gap_k >= 3.0, f"손잡이와 팔 {gap_k:.1f} mm")
    fg = (99.0, "")
    for h in np.linspace(H_MIN, H_MAX, 11):
        others = {"팔 1": arm_solid(1, h), "팔 2": arm_solid(2, h), **hardware(h), "자 A": fix_solid()}
        fg = min(fg, X.finger_gap((KX, YA + h + KD), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(홈 두 곳의 마찰, 자 B 에 1 뉴턴 짐과 책상 마찰)"))
    rows.add(*X.lock_row(lock_table()))
    # 부러짐: 끝에서는 자 B 가 자 A 와 막대에 바로 닿음. 팔과 핀에 힘이 걸리는 것은 손잡이를 옆(x)으로 밀 때(자 B 는 x 로 못 감)
    worst = {}
    for h in np.linspace(H_MIN, H_MAX, 11):
        q = side_push(float(h))
        for k, v in q.items():
            worst[k] = max(worst.get(k, 0.0), v)
    z_pin = worst["홈"] * (RT - (PIN_Z + RT) / 2) / (math.pi * PIN ** 3 / 32)
    z_p2 = max(worst["P2"] * ((Z2[0] + Z2[1]) / 2 - RT), worst["P1"] * ((Z1[0] + Z1[1]) / 2 - RT), worst["C"] * ARM_T) / (math.pi * K.SKEWER_D ** 3 / 32)
    z_arm = worst["팔"] / (ARM_T * (ARM_W ** 3 - K.TURN_D ** 3) / (6 * ARM_W))
    z_knob = X.HOLD * (KNOB_TOP - RT) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    span = K.hole(STRIP_HOLES[0][1])[0] - K.hole(STRIP_HOLES[0][0])[0]
    z_strip = (X.HOLD / (2 * RX)) * span ** 2 / 8 / (STRIP_T * STRIP_W ** 2 / 6)
    z_sp = (X.HOLD / 3) * (STRIP_T / 2) / (math.pi * PIN_D ** 3 / 32)
    rows.stress([("홈 속 핀 뿌리", z_pin, X.LIM_X), ("핀 꼬치", z_p2, X.LIM_SK), ("팔의 가운데 굽힘", z_arm, X.LIM_P), ("손잡이 뿌리", z_knob, X.LIM_X),
                 ("첫째 막대 굽힘", z_strip, X.LIM_P), ("막대 핀 뿌리", z_sp, X.LIM_X)],
                note=f"손잡이를 옆으로 밀 때 핀 하나가 받는 힘 최대 홈 {worst['홈']:.0f}, 가운데 {worst['C']:.0f} 뉴턴. 멀리 끝까지 더 밀 때 힘은 막대가 고르게 받는다고 봄")
    foot = a_plan()
    top = YA + H_MIN - RW / 2
    pts_ = {"윗 가장자리(자 B 가 누름)": [(x, top, RT / 2) for x in (-RX + 2.0, -46.0, 46.0, RX - 2.0)],
            "팔의 핀": [(XP, YA, Z1[1]), (XS0, YA, RT), (XS1, YA, RT)],
            "자 A 윗면": [(x, y, RT) for x in (-RX, 0.0, RX) for y in (YLO, YA)]}
    rows.pegs(X.anchor_pull(foot, [K.hole(h) for h in A_HOLES], pts_), len(A_HOLES))
    base = [board_solid()]
    path = X.assembly(base, [("자 A", fix_solid(), (0.0, 0.0, 1.0), 20.0)])
    path += X.assembly([board_solid(), fix_solid()], [(f"꼬치 {h}", a_stick(h), (0.0, 0.0, 1.0), 20.0) for h in A_HOLES])
    h = H_MID
    p = pts(h)
    hw = hardware(h)
    built = [board_solid(), fix_solid(), *(a_stick(q) for q in A_HOLES)]
    path += X.assembly(built, [("P1 꼬치", hw["P1 꼬치"], (0.0, 0.0, 1.0), 20.0), ("자 B", move_solid(h), (0.0, 0.0, 1.0), 30.0),
                               ("P2 꼬치", hw["P2 꼬치"], (0.0, 0.0, 1.0), 25.0), ("P2 아래 고리", hw["P2 아래 고리"], (0.0, 0.0, 1.0), 25.0),
                               ("팔 1과 가운데 꼬치", arm_solid(1, h) + hw["가운데 꼬치"], (0.0, 0.0, 1.0), 30.0),
                               ("팔 2", arm_solid(2, h), (0.0, 0.0, 1.0), 30.0), ("P1 고리", hw["P1 고리"], (0.0, 0.0, 1.0), 20.0),
                               ("가운데 위 고리", hw["가운데 위 고리"], (0.0, 0.0, 1.0), 20.0), ("P2 위 고리", hw["P2 위 고리"], (0.0, 0.0, 1.0), 20.0)])
    for k in range(3):
        path += X.assembly([board_solid(), *statics().values(), *movers(max(H_MIN, STRIP_H[k] - 5.0)).values(), *(strip_solid(i) for i in range(k))],
                           [(f"막대 {k + 1}", strip_solid(k), (0.0, 0.0, 1.0), 25.0)])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    # 요점 보임: 원본을 처음 볼 때의 눈 자리(모델의 (x, 위 y, 앞 z) 는 여기의 (x, z, y 의 반대))
    ctr = np.array([0.0, YA + H_MID / 2, Z2[1]])
    eye = tuple(ctr + np.array([0.0, -(2.423 - 0.25), 3.717 - 0.24]) * 50.0)
    items = {
        "팔 둘": lambda h: [(x, y, (Z1[1] if w == 1 else Z2[1]) + 0.05) for w, a, b in ((1, "S1", "P1"), (2, "S2", "P2")) for u in np.linspace(0.05, 0.95, 24)
                          for x, y in [tuple(np.array(pts(h)[a]) * (1 - u) + np.array(pts(h)[b]) * u)] if w == 2 or abs(u - 0.5) > 0.06],
        "자 B 뒤 가장자리": lambda h: [(x, YA + h + RW / 2 - 1.0, RT + 0.05) for x in np.linspace(-85, 85, 30)],
        "홈 속 핀 자리(팔 끝 윗면)": lambda h: [(pts(h)[k][0] + 4.0 * math.cos(a), pts(h)[k][1] + 4.0 * math.sin(a), (Z1[1] if k == "S1" else Z2[1]) + 0.05) for k in ("S1", "S2") for a in np.arange(12) * math.pi / 6],
    }
    got = X.seen(items, lambda h: [*movers(h).values(), fix_solid()], [float(v) for v in np.linspace(H_MIN, H_MAX, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_P2[1] <= 40 and RINGS == {2: 3, 4: 1}
             and Z_P1[1] >= Z1[1] + 2.0 and Z_P2[1] >= Z2[1] + 2.0 and Z_C[1] >= Z2[1] + 2.0 and -K.BOARD_T + SK_A <= RT,
             f"{CUT_TXT}. 핀 꼬치 앞 끝 높이 {Z_P1[1]:g}, {Z_C[1]:g}, {Z_P2[1]:g} mm. 자 A 를 붙든 꼬치는 자 윗면 아래 {RT - (SK_A - K.BOARD_T):g} mm. 고리 2 mm 3개, 4 mm 1개")
    used = {15: 0, 20: 0}
    for t_ in Tx[1:]:
        for n_ in re.findall(r"(15|20) mm 꼬치 (\d+)개", t_):
            used[int(n_[0])] += int(n_[1])
        used[15] += len(re.findall(r"15 mm 꼬치를", t_))
        used[20] += len(re.findall(r"20 mm 꼬치를", t_))
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    holes = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == {15: 14, 20: 1} and 4 <= len(Tx) <= 7 and holes == set(names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {holes}")
    return rows.rows


# ═════════════════ 그림 ═════════════════
def arm_fig(f, h, which, op=0.95):
    f.printed(arm_plan(which, h), op)


def draw_rulers(f, h, knob=True):
    for y, let in ((YA, LET_A), (YA + h, (LET_B[0], LET_B[1] + h, LET_B[2]))):
        f.printed(a_plan() if y == YA else ruler_plan(y), 0.9)
        f.path(slot_plan(y), "#ffffff", "#334155", 0.8)
        f.path(letter(*let), "#334155", "none", 0)
    if knob:
        f.path(Point(KX, YA + h + KD).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)


def draw_assembly():
    f = K.Fig(1180, 930)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.at(590, 850, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    for k in range(3):
        f.printed(strip_plan(k), 0.95)
    h = H_NEAR                                             # 막대 셋이 함께 놓일 수 있는 자리
    f.path(ruler_plan(YA + H_MAX), "none", "#64748b", 1.2)
    f.path(arm_plan(1, H_MAX), "none", "#94a3b8", 1.0)
    f.path(arm_plan(2, H_MAX), "none", "#94a3b8", 1.0)
    draw_rulers(f, h)
    arm_fig(f, h, 1)
    arm_fig(f, h, 2, 0.95)
    p = pts(h)
    for k in ("P1", "C", "P2"):
        f.path(Point(*p[k]).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*p[k], name="")
    for k in ("S1", "S2"):
        f.path(Point(*p[k]).buffer(PIN / 2, 24), "#c8553d", "#7f1d1d", 0.8)
    for q in A_HOLES:
        f.skewer_end(*K.hole(q), name="")
        f.text(K.hole(q)[0], K.hole(q)[1] + 6.0, q, "hn")
    for pp in STRIP_HOLES:
        for q in pp:
            x, y = K.hole(q)
            f.path(Point(x, y).buffer(PIN_D / 2, 16), "#475569", "none", 0)
            f.text(x, y + 6.5, q, "hn")
    f.arc_arrow(KX + 32, YA + h + KD, 13, 60, 120)
    f.label(-30, YA - 14, -70, 6, "자 A(꼬치 열둘로 붙들어요)", "start", "s")
    f.label(45, YA + h + 4, 52, YA + h + 17, "자 B(손잡이로 밀고 당겨요)", "start", "s")
    f.label(*p["C"], p["C"][0] + 34, p["C"][1] - 13, "가운데 핀", "start", "s")
    f.label(p["S1"][0], p["S1"][1], -100, YA + h + 17, "홈 속 핀", "start", "s")
    f.label(p["P1"][0], p["P1"][1], 80, 8, "돌기만 하는 핀", "start", "s")
    f.label(-60, K.hole(STRIP_HOLES[0][0])[1], -100, 164, "평행선 막대 1, 2, 3(위에서부터)", "start", "s")
    f.text(0, -6, f"셋째 막대 자리의 모습. 회색 선 = 자 B 를 가장 멀리 보낸 모습. 두 팔이 펴졌다 접히며 자 사이가 {H_MIN:g}~{H_MAX:g} mm 로 바뀌어도 두 자는 평행해요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 800)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)
    s = 2.7

    def ruler(cx, cy, title, fixed):
        f.at(cx, cy, s)
        f.text(cx, cy - (105 if fixed else 72), title, "t", "middle", px=True)
        g = affinity.translate(a_plan() if fixed else ruler_plan(YA), 0, -YA)
        f.printed(g, 1.0)
        f.path(affinity.translate(slot_plan(YA), 0, -YA), "#ffffff", "#334155", 0.8)
        f.path(Point(XP, 0).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 0.8)
        f.path(affinity.translate(letter(*(LET_A if fixed else LET_B)), 0, -YA), "#334155", "none", 0)
        if fixed:
            for q in A_HOLES:
                f.path(Point(K.hole(q)[0], K.hole(q)[1] - YA).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 0.8)
        else:
            f.path(Point(KX, KD).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
        low = YLO - YA if fixed else -RW / 2
        f.dimension(-RX, low - 4, RX, low - 4, f"{2 * RX:g}(두께 {RT:g}, 폭 {RW / 2 - low:g})", (0, 14))

    ruler(300, 170, "자 A(넓은 자, 윗 가장자리가 멈춤)", True)
    ruler(880, 190, "자 B(손잡이 한 몸)", False)
    for which, cy in ((1, 300), (2, 402)):
        f.at(300 - L / 2 * 3.0 + 80, cy, 3.0)
        f.text(300 - L / 2 * 3.0 + 80, cy - 30, f"팔 {which}(두께 {ARM_T:g}, {'밑에 홈 속 핀' if which == 1 else '밑에 턱과 홈 속 핀'} 지름 {PIN:g})", "t", "start", px=True)
        f.printed(arm_local(), 1.0)
        mid = K.FIT_D if which == 1 else K.TURN_D
        f.path(Point(L / 2, 0).buffer(mid / 2, 24), "#ffffff", "#334155", 0.8)
        f.path(Point(L, 0).buffer(K.TURN_D / 2, 24), "#ffffff", "#334155", 0.8)
        f.path(Point(0, 0).buffer(PIN / 2, 24), "#c8553d", "none", 0)
        f.dimension(0, -ARM_W / 2 - 3, L, -ARM_W / 2 - 3, f"{L:g}(핀 사이)", (0, 12))
    a, b = strip_plan(0).bounds[0], strip_plan(0).bounds[2]
    mx, my = (a + b) / 2, K.hole(STRIP_HOLES[0][0])[1]
    f.at(400, 532, 3.0)
    f.text(400, 480, f"평행선 막대 3개(핀 셋, 두께 {STRIP_T:g}, 핀 지름 {PIN_D:g}, 핀 길이 {PIN_L:g})", "t", "middle", px=True)
    f.printed(affinity.translate(strip_plan(0), -mx, -my), 1.0)
    for q in STRIP_HOLES[0]:
        f.path(Point(K.hole(q)[0] - mx, 0).buffer(PIN_D / 2, 24), "#475569", "none", 0)
    f.dimension(a - mx, -STRIP_W / 2 - 4, b - mx, -STRIP_W / 2 - 4, f"{b - a:g}(양 끝 핀 사이 {K.hole(STRIP_HOLES[0][-1])[0] - K.hole(STRIP_HOLES[0][0])[0]:g})", (0, 14))
    # 옆모습: 가운데 핀의 층
    f.at(960, 500, 7.0)
    f.text(960, 290, "가운데 핀을 옆에서 본 층(아래가 책상 쪽)", "t", "middle", px=True)
    for z0, z1, w, fill, lab in ((Z1[0], Z1[1], 16.0, "#fbbf77", "팔 1"), (Z2[0], Z2[1], 16.0, "#fde68a", "팔 2"), (Z2[1], Z2[1] + 2, K.RING_OD, "#99d6cc", "2 mm 고리")):
        f.path(box(-w / 2, z0, w / 2, z1), fill, "#334155", 0.9)
        f.text(w / 2 + 2, (z0 + z1) / 2 - 0.8, lab, "s", "start")
    f.path(box(-K.SKEWER_D / 2, Z_C[0], K.SKEWER_D / 2, Z_C[1]), "#c8a165", "#6b4f2a", 0.9)
    f.text(0, Z_C[0] - 4, "15 mm 꼬치", "s")
    K.notes(f, 600, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 3개, 4 mm 1개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    h = H_MID
    p = pts(h)
    a, b = a_plan(), unary_union([ruler_plan(YA + h), Point(KX, YA + h + KD).buffer(KNOB_R, 32)])
    s = [strip_plan(k) for k in range(3)]
    b_at = lambda q: unary_union([ruler_plan(YA + q), Point(KX, YA + q + KD).buffer(KNOB_R, 32), arm_plan(1, q), arm_plan(2, q)])     # noqa: E731
    cap3 = Tx[2]
    sk_a = list(A_HOLES)
    pin = lambda k: Point(*p[k]).buffer(K.SKEWER_D / 2 + 1.0, 16)        # noqa: E731
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[a], sk=sk_a, text=[(72, YA + 44, "15 mm 핀")], arrows=[(73, YA + 40, 75, YA + 3)]),
        dict(cap=cap3, old=[a], sk_old=sk_a, new=[b, pin("P2")], text=[(75, YA + h + 16, "20 mm 핀, 4 mm 고리")]),
        dict(cap=Tx[3], old=[a, b], sk_old=sk_a, new=[arm_plan(1, h), pin("C")], text=[(p["C"][0], p["C"][1] + 20, "가운데 15 mm 꼬치")]),
        dict(cap=Tx[4], old=[a, b, arm_plan(1, h)], sk_old=sk_a, new=[arm_plan(2, h)], text=[(p["C"][0], p["C"][1] + 20, "2 mm 고리 셋")]),
        dict(cap=Tx[5], old=[a, b_at(H_MID)], sk_old=sk_a, new=[s[0], s[1]], text=[(30, 147, "C13, G13, S13"), (30, 108, "C11, G11, S11")]),
        dict(cap=Tx[6], old=[a, b_at(H_NEAR), s[0], s[1]], sk_old=sk_a, new=[s[2]], arrows=[(40, 134, 40, 108)], text=[(30, 92, "C9, G9, S9")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    h = H_NEAR                                             # 막대 셋이 함께 놓일 수 있는 자리
    hw = hardware(h)
    pr = lambda f_, m: dict(kind="print", file=f"324-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    rg = lambda t, m: dict(kind="ring", t=t, solid=m)                                           # noqa: E731
    p = pts(h)
    nm = lambda k: K.name_of(*p[k]) or ""                                                       # noqa: E731
    return dict(turn=0, view=dict(az=-14, el=14, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=f"뒤판을 눕혀요. 자 A(넓은 자)를 올리고 아래 줄 {', '.join(A_LOW)} 구멍에 15 mm 꼬치 6개를 꽂아요.", add=[pr("ruler-a", fix_solid()), *[sk(SK_A, q, a_stick(q)) for q in A_LOW]]),
        dict(text=f"윗줄 {', '.join(A_HIGH)} 구멍에도 15 mm 꼬치 6개를 꽂아요. 자 A 의 핀 구멍에는 15 mm 꼬치 1개를 바닥까지 꽂아요.", add=[*[sk(SK_A, q, a_stick(q)) for q in A_HIGH], sk(SK_P1, "자 A 핀", hw["P1 꼬치"])]),
        dict(text=Tx[2], add=[pr("ruler-b", move_solid(h)), sk(SK_P2, "자 B 핀", hw["P2 꼬치"]), rg(4, hw["P2 아래 고리"])]),
        dict(text=Tx[3], add=[sk(SK_C, "가운데", hw["가운데 꼬치"]), pr("arm-1", arm_solid(1, h))]),
        dict(text=Tx[4], add=[pr("arm-2", arm_solid(2, h)), rg(2, hw["P1 고리"]), rg(2, hw["가운데 위 고리"]), rg(2, hw["P2 위 고리"])]),
        dict(text=Tx[5] + " 그림의 자 B 는 셋째 막대 자리에 있어요.", add=[pr("strip", strip_solid(0)), pr("strip", strip_solid(1))]),
        dict(text=Tx[6], add=[pr("strip", strip_solid(2))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
