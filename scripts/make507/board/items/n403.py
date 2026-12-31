# 403 원호 그리는 자(사이클로그래프) — 출력만으로 만들기
# 굳은 각 틀(곧은 두 변이 꼭짓점에서 약 122도로 한 몸)의 두 곧은 홈에 붙박이 핀 둘을 꿰어 밀면,
# 핀은 호 본과 한 몸인 지름 10 기둥이고 그 속으로 꼬치가 지나 뒤판에 박힌다(가는 꼬치만으로는 핀에 걸리는 힘 122 N 을 못 버팀).
# 원본의 버팀 자는 뺐다(가운데를 밀면 물림). 손잡이는 꼭짓점 바로 뒤.
# 꼭짓점에서 두 핀을 보는 각이 늘 같아(원주각) 꼭짓점이 두 핀을 지나는 원호 위를 간다.
# 꼭짓점의 보는 구멍 아래에 호 본(얇은 판)의 둥근 홈이 늘 보여 원호임을 견준다. 호 본의 홈은 틀에 닿지 않는다(이끄는 것은 곧은 홈 둘과 핀 둘뿐).
# 원본: src/mm507/models/m403.ts, 설계표 docs/mm507-sheets/403.md. 원본의 자 가장자리(핀에 대기만 함)를 여기서는 홈으로 바꿔 떨어지지 않게 했다.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0). th = 원의 가운데에서 본 꼭짓점의 각(도, 90 이 가장 높음).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 403
NAME = "원호 그리는 자(사이클로그래프)"
MODEL = "m403"

# ═════════════════ 크기와 자리 (원본 모델 1 단위 = 50 mm) ═════════════════
CH, VS = 80.0, 22.0                                   # 현(두 꼬치 사이), 화살(원호의 높이)
YC = 90.0                                             # 현의 높이(뒤판 8 줄)
R = (CH * CH / 4 + VS * VS) / (2 * VS)                # 원의 반지름 47.36
OC = (0.0, YC - (R - VS))                             # 원의 가운데(현 아래 25.4)
HALF = math.atan2(CH / 2, VS)                         # 꼭짓점 각의 반(61.19도)
P1, P2 = (-CH / 2, YC), (CH / 2, YC)
TH_P = 180.0 - math.degrees(math.asin((R - VS) / R))  # 원에서 P1 의 각
TRAVEL = 35.0                                         # 꼭짓점이 가운데에서 좌우로 가는 각
TH_LO, TH_HI = 90.0 - TRAVEL, 90.0 + TRAVEL
S0 = 2 * R * math.sin(math.radians(TH_P - TH_HI) / 2)     # 홈 끝: 꼭짓점에서 꼬치까지 가장 가까울 때
S1 = 2 * R * math.sin(math.radians(TH_P - TH_LO) / 2)     # 가장 멀 때
E1 = (-math.sin(HALF), -math.cos(HALF))               # 꼭짓점에서 왼쪽 꼬치 쪽(틀의 제 좌표)
E2 = (math.sin(HALF), -math.cos(HALF))

PT = 3.0                                              # 호 본 두께
GD, GW = 1.0, 1.8                                     # 호 본의 금(홈) 깊이, 폭
FT = 8.0                                              # 각 틀 두께
Z_F0, Z_F1 = PT, PT + FT
AW = 24.5                                             # 두 변의 폭
SB = S1 + 3.0                                         # 두 변의 끝(둥근 끝의 가운데, 꼭짓점에서)
KNOB = (0.0, 20.0)                                    # 손잡이 자리(틀의 제 좌표): 꼭짓점 바로 먼 쪽. 도는 순간 가운데(꼭짓점의 지름 맞은편)에서 가장 멀어 안 잠김
SIGHT = 10.0
SINK_D = 18.0                                         # 보는 구멍 윗입의 비스듬히 넓힌 지름(비스듬히 봐도 아래 금이 보임)
PIN_D = 10.0                                          # 핀 기둥(호 본과 한 몸, 속으로 꼬치가 지나 뒤판에 박힘)
SLOT_W = PIN_D + (K.TURN_D - K.SKEWER_D)              # 곧은 홈의 폭
CAP_D = 16.0                                          # 틀이 들리지 않게 꼬치 끝에 끼우는 넓은 고리                                          # 보는 구멍 지름
KNOB_R, KNOB_TOP = 7.0, 40.0
Z_RING0, Z_RING1 = Z_F1 + 0.3, Z_F1 + 2.3            # 넓은 고리의 높이
SK_P, SK_H = 20, 15
Z_P = (-K.BOARD_T, -K.BOARD_T + SK_P)
Z_H = (-K.BOARD_T, -K.BOARD_T + SK_H)

PLATE_X, PLATE_Y0, PLATE_Y1 = 80.0, 30.0, 138.0       # 호 본
HOLD_XY = ((-40.0, 40.0), (0.0, 40.0), (40.0, 40.0), (-20.0, 60.0), (20.0, 60.0), (-70.0, 130.0), (70.0, 130.0))   # 호 본을 붙드는 꼬치: 틀이 안 오는 자리

PIV = ("G8", "O8")
HOLDS = ("G3", "K3", "O3", "I5", "M5", "D12", "R12")
RINGS = {}
BUY = []
SKEWERS = [dict(len=SK_P, count=2, use="핀 기둥 속을 지나 뒤판에 박히는 꼬치(현의 두 끝)", at=list(PIV)),
           dict(len=SK_H, count=7, use="호 본 붙들기", at=list(HOLDS))]


# ═════════════════ 자세 ═════════════════
def apex(th):
    t = math.radians(th)
    return (OC[0] + R * math.cos(t), OC[1] + R * math.sin(t))


def tilt(th):
    return (th - 90.0) / 2


def world(p, th):
    """틀의 제 좌표 p 가 자세 th 에서 어디인가"""
    g, q = math.radians(tilt(th)), apex(th)
    return (q[0] + math.cos(g) * p[0] - math.sin(g) * p[1], q[1] + math.sin(g) * p[0] + math.cos(g) * p[1])


def local(p, th):
    g, q = math.radians(tilt(th)), apex(th)
    x, y = p[0] - q[0], p[1] - q[1]
    return (math.cos(g) * x + math.sin(g) * y, -math.sin(g) * x + math.cos(g) * y)


def along(e, s):
    return (e[0] * s, e[1] * s)


# ═════════════════ 평면 윤곽 ═════════════════
def rr(x0, y0, x1, y1, r=3.0):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def slot_plan(e):
    return LineString([along(e, S0), along(e, S1)]).buffer(SLOT_W / 2, 32)


@lru_cache(None)
def frame_outline():
    arms = [LineString([(0.0, 0.0), along(e, SB)]).buffer(AW / 2, 32) for e in (E1, E2)]
    head = [LineString([(0.0, 0.0), KNOB]).buffer(8.0, 32), Point(*KNOB).buffer(9.5, 48)]
    return unary_union([*arms, *head]).buffer(4.0, 32).buffer(-4.0, 32)


@lru_cache(None)
def frame_plan():
    return frame_outline().difference(unary_union([slot_plan(E1), slot_plan(E2), Point(0, 0).buffer(SIGHT / 2, 48)]))


def at_pose(g, th):
    q = apex(th)
    return affinity.translate(affinity.rotate(g, tilt(th), origin=(0, 0)), *q)


def plate_outline():
    main = rr(-PLATE_X, PLATE_Y0, PLATE_X, PLATE_Y1, 6.0)
    return main


def arc_pts(a0, a1, n=80):
    return [apex(a) for a in np.linspace(a0, a1, n)]


def marks():
    """호 본 윗면의 금: 원호(두 꼬치 사이), 현, 화살. 핀 기둥 둘레 7.5 mm 는 비움"""
    arc = LineString(arc_pts(180.0 - TH_P, TH_P, 160))
    chord = LineString([P1, P2])
    sag = LineString([(0.0, YC), (0.0, YC + VS)])
    gap = unary_union([Point(*P1).buffer(7.5, 48), Point(*P2).buffer(7.5, 48)])
    return unary_union([g.difference(gap).buffer(GW / 2, 16) for g in (arc, chord, sag)])


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


@lru_cache(None)
def plate_solid():
    m = K.prism(plate_outline(), 0.0, PT)
    holes = unary_union([K.fit_hole(*p) for p in (P1, P2, *HOLD_XY)])
    m = m - K.prism(marks(), PT - GD, PT + 1.0)
    for p in (P1, P2):
        m = m + cyl(PIN_D, PT - 0.5, Z_F1, *p)
    return m - K.prism(holes, -1.0, Z_F1 + 1.0)


@lru_cache(None)
def frame_local():
    """눕혀 뽑는 그대로(두께 0~FT, 손잡이 위)"""
    m = K.prism(frame_plan(), 0.0, FT)
    prof = [(0.0, FT - 0.5), (KNOB_R, FT - 0.5), (KNOB_R, KNOB_TOP - Z_F0 - 1.0), (KNOB_R - 1.0, KNOB_TOP - Z_F0), (0.0, KNOB_TOP - Z_F0)]
    depth = (SINK_D - SIGHT) / 2
    m = m - mf.Manifold.cylinder(depth + 0.01, SIGHT / 2, SINK_D / 2, 64).translate((0.0, 0.0, FT - depth))
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KNOB[0], KNOB[1], 0.0))


def frame_solid(th):
    q = apex(th)
    return frame_local().rotate((0.0, 0.0, tilt(th))).translate((q[0], q[1], Z_F0))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def cap_plan():
    return Point(0, 0).buffer(CAP_D / 2, 64).difference(Point(0, 0).buffer(K.RING_D / 2, 64))


def ring_at(p):
    return K.prism(affinity.translate(cap_plan(), *p), Z_RING0, Z_RING1)


def fixed_sticks():
    return {**{f"꼬치 {h}": stick(K.hole(h), *Z_P) for h in PIV}, **{f"꼬치 {h}": stick(K.hole(h), *Z_H) for h in HOLDS}}


def statics():
    return {"뒤판": board_solid(), "호 본": plate_solid(), **fixed_sticks(), "왼쪽 고리": ring_at(P1), "오른쪽 고리": ring_at(P2)}


def movers(th):
    return {"각 틀": frame_solid(th)}


# ═════════════════ 셈: 힘의 평형 ═════════════════
def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def slots_at(th):
    """자세 th 에서 두 꼬치의 (자리, 홈 방향, 홈에 곧은 방향): 세계 좌표"""
    g, out = math.radians(tilt(th)), []
    for p, e in ((P1, E1), (P2, E2)):
        d = np.array([math.cos(g) * e[0] - math.sin(g) * e[1], math.sin(g) * e[0] + math.cos(g) * e[1]])
        out.append((np.array(p), d, np.array([-d[1], d[0]])))
    return out


def velocity(p, th):
    """th 가 1 라디안 늘 때 틀에 붙은 점(세계 좌표 p)의 속도"""
    q = np.array(apex(th))
    t = math.radians(th)
    r = np.asarray(p, float) - q
    return np.array([-R * math.sin(t), R * math.cos(t)]) + 0.5 * np.array([-r[1], r[0]])


def push_model(hand_local, th, sense, dev, mu, load=1.0, mass=0.040):
    """틀의 점 hand_local 을 그 점이 가는 쪽에서 dev 도 비스듬히 밀어 천천히 움직이는 데 드는 힘 N(못 움직이면 inf).
    꼬치는 홈에 곧게만 버티고 마찰은 미끄러지는 쪽의 반대. load: 가는 것을 거스르는 짐(미는 점에)"""
    h = np.array(world(hand_local, th))
    v = velocity(h, th) * sense
    u = v / np.linalg.norm(v)
    a = math.radians(dev)
    d = np.array([u[0] * math.cos(a) - u[1] * math.sin(a), u[0] * math.sin(a) + u[1] * math.cos(a)])
    drag = -u * (load + mu * mass * 9.81)
    S = slots_at(th)
    best = math.inf
    for s1 in (1.0, -1.0):
        for s2 in (1.0, -1.0):
            cols = [(d, cross(h, d))]
            for (p, e, n), s in zip(S, (s1, s2)):
                slide = 1.0 if float(velocity(p, th) @ e) * sense > 0 else -1.0      # 틀이 꼬치 곁을 지나가는 쪽
                f = n * s - mu * slide * e                                           # 누르는 크기 1 일 때
                cols.append((f, cross(p, f)))
            A = np.array([[c[0][0] for c in cols], [c[0][1] for c in cols], [c[1] for c in cols]])
            b = -np.array([drag[0], drag[1], cross(h, drag)])
            if abs(np.linalg.det(A)) < 1e-9:
                continue
            x = np.linalg.solve(A, b)
            if (x >= -1e-9).all():
                best = min(best, float(x[0]))
    return best


def grid_points():
    """손이 잡을 수 있는 틀 위의 점(제 좌표): 두 변의 양 옆, 버팀 자, 꼭짓점, 손잡이"""
    pts = [(0.0, 0.0), KNOB]
    g = frame_outline()
    for s in np.arange(0.0, g.exterior.length, 6.0):
        q = g.exterior.interpolate(s)
        pts.append((q.x, q.y))
    return pts


DEVS = (-15.0, 0.0, 15.0)
THS = tuple(float(v) for v in np.linspace(TH_LO, TH_HI, 17))


def hand_table():
    out = {}
    for who, pts in (("손잡이", [KNOB]), ("각 틀 어디든", grid_points())):
        out[who] = {mu: {f"{'오른쪽' if s < 0 else '왼쪽'}으로 {d:g}도": min(999.0, max(push_model(p, th, s, d, mu) for p in pts for th in THS))
                         for s in (-1, 1) for d in DEVS} for mu in (0.2, 0.3, 0.5)}
    return out


def lock_table():
    ths = THS[::4]
    out = {}
    for who, pts in (("손잡이", [KNOB]), ("각 틀 어디든", grid_points()[::2])):
        tab = {}
        for s in (-1, 1):
            for d in DEVS:
                ok = lambda mu: all(math.isfinite(push_model(p, th, s, d, mu, load=0.01, mass=0.0)) for p in pts for th in ths)   # noqa: E731,B023
                tab[f"{'오른쪽' if s < 0 else '왼쪽'}으로 {d:g}도"] = X.first_lock(ok, top=2.0, step=0.1)
        out[who] = tab
    return out


def reactions(hand_local, th, F, stop):
    """홈 끝에 닿은 자세(th)에서 틀의 점을 F(세계, N)로 밀 때 꼬치 둘이 틀에 주는 힘 [(자리, 힘)]. stop: 끝막이가 되는 꼬치(0 또는 1). 끝막이가 당기게 되면 None"""
    h = np.array(world(hand_local, th))
    S = slots_at(th)
    p, e, _ = S[stop]
    s_here = math.hypot(*local((float(p[0]), float(p[1])), th))
    inward = e if s_here < (S0 + S1) / 2 else -e                                   # 홈 끝이 꼬치를 되미는 반대: 틀이 받는 힘의 방향
    inward = -inward
    cols = [S[0][2], S[1][2], inward]
    at = [S[0][0], S[1][0], p]
    A = np.array([[c[0] for c in cols], [c[1] for c in cols], [cross(q, c) for q, c in zip(at, cols)]])
    x = np.linalg.solve(A, -np.array([F[0], F[1], cross(h, F)]))
    if x[2] < -1e-9:
        return None
    out = [x[0] * cols[0], x[1] * cols[1]]
    out[stop] = out[stop] + x[2] * cols[2]
    return [(S[0][0], out[0]), (S[1][0], out[1])]


@lru_cache(None)
def stop_cases():
    """양 끝 자세에서 틀 둘레 어디든 50 N 을 10도마다: [(꼬치 힘의 큰 것, th, 점, F, 반력)]"""
    out = []
    for th in (TH_LO, TH_HI):
        for p in grid_points():
            for a in range(0, 360, 10):
                F = X.HOLD * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))])
                for stop in (0, 1):
                    r = reactions(p, th, F, stop)
                    if r is not None:
                        out.append((max(float(np.linalg.norm(f)) for _, f in r), th, p, F, r))
    out.sort(key=lambda q: -q[0])
    return out


def fe_cases():
    """평면 유한 요소에 넣을 짐: 꼬치 힘이 가장 큰 것과, 손이 누르는 곳(두 끝, 손잡이 자리, 꼭짓점, 두 변의 가운데)마다 가장 센 것"""
    spots = {"왼쪽 끝": along(E1, SB + AW / 2), "오른쪽 끝": along(E2, SB + AW / 2), "손잡이 자리": (0.0, KNOB[1] + 9.5), "꼭짓점 옆": (AW / 2 + 1.0, 3.0),
             "왼쪽 변 가운데": (along(E1, 40)[0] - math.cos(HALF) * AW / 2, along(E1, 40)[1] + math.sin(HALF) * AW / 2), "오른쪽 변 가운데": (along(E2, 40)[0] + math.cos(HALF) * AW / 2, along(E2, 40)[1] + math.sin(HALF) * AW / 2)}
    out = {}
    for nm, p in spots.items():
        best = None
        for th in (TH_LO, TH_HI):
            for a in range(0, 360, 15):
                F = X.HOLD * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))])
                for stop in (0, 1):
                    r = reactions(p, th, F, stop)
                    if r is None:
                        continue
                    # 힘과 팔 길이의 곱(안쪽 굽힘의 어림)이 가장 큰 것
                    h = np.array(world(p, th))
                    score = max(float(np.linalg.norm(f)) * float(np.linalg.norm(q - h)) for q, f in r)
                    if best is None or score > best[0]:
                        best = (score, th, p, F, r)
        out[nm] = best
    return out


def fe_run(i):
    """plane_fe 한 번(짐 i)"""
    nm, (_, th, p, F, r) = list(fe_cases().items())[i]
    g = math.radians(tilt(th))
    rot = lambda v: (float(math.cos(g) * v[0] + math.sin(g) * v[1]), float(-math.sin(g) * v[0] + math.cos(g) * v[1]))     # noqa: E731
    loads = [("edge", p, rot(F), 6.0)]
    for q, f in r:
        lq = local((float(q[0]), float(q[1])), th)
        e = E1 if lq[0] < 0 else E2
        n = np.array([-e[1], e[0]])
        fl = np.array(rot(f))
        sn = float(fl @ n)                                                        # 홈 벽에 곧은 몫: 꼬치가 벽을 미는 자리
        wall = np.array(lq) - math.copysign(SLOT_W / 2, sn) * n if abs(sn) > 1e-9 else np.array(lq)
        se = float(fl @ np.array(e))
        if abs(sn) > 0.05:
            loads.append(("edge", (float(wall[0]), float(wall[1])), tuple((sn * n).tolist()), 2.5))
        if abs(se) > 0.05:                                                        # 홈 끝의 둥근 벽
            end = along(e, S0 if math.hypot(*lq) < (S0 + S1) / 2 else S1)
            sign = -1.0 if math.hypot(*lq) < (S0 + S1) / 2 else 1.0
            at = (end[0] + sign * e[0] * SLOT_W / 2, end[1] + sign * e[1] * SLOT_W / 2)
            loads.append(("edge", at, (float(se * e[0]), float(se * e[1])), 2.5))
    return X.plane_fe(frame_plan(), loads, [], FT, cells=2500)


def overhang_span():
    """틀이 호 본 밖으로 가장 멀리 나가는 거리 mm"""
    pl, best = plate_outline(), 0.0
    for th in THS:
        for p in np.array(at_pose(frame_outline(), th).exterior.coords)[::3]:
            best = max(best, pl.distance(Point(*p)))
    return best


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    disc = lambda p, d: fat(Point(*p).buffer(d / 2, 24))                         # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "호 본": ("fix", fat(plate_outline()), PT),
           "각 틀": ("a", fat(frame_plan()), Z_F1),
           "손잡이": ("a", disc(KNOB, 2 * KNOB_R), KNOB_TOP)}
    for nm, p in (("왼쪽 핀과 넓은 고리", P1), ("오른쪽 핀과 넓은 고리", P2)):
        out[nm] = ("fix", disc(p, CAP_D), Z_P[1])
    for h in HOLDS:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_H[1])
    return out


def pose_of(th, e):
    return {"a": (tilt(th), apex(th))}


def slide_path():
    return X.Path("각 틀의 어디든 잡고 밀어 오가기", pose_of, TH_LO, TH_HI, "swing", hand=[("a", (0.0, 0.0)), ("a", KNOB), ("a", along(E1, SB)), ("a", along(E2, SB))],
                  same="꼬치 자리와 홈의 방향은 윤곽 오차에 안 바뀜")


def pinch_plays():
    g = 0.2
    return {"a": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def pinch_skip():
    return {frozenset(("각 틀", n)): "홈에 꿴 제 핀과 그 고리(고리는 틀 윗면 0.3 위에 얹힘)" for n in ("왼쪽 핀과 넓은 고리", "오른쪽 핀과 넓은 고리")}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, TH_LO), TH_HI)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [slide_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def whole_pin():
    """참고: 틀과 꼬치·고리를 빼지 않고 통째로 넣은 값"""
    def bodies(e):
        a = pinch_bodies(e)
        return {k: a[k] for k in ("각 틀", "왼쪽 핀과 넓은 고리", "오른쪽 핀과 넓은 고리")}
    return X.Pinch(bodies, [slide_path()], plays=pinch_plays(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = "20 mm 2개, 15 mm 7개"
GUIDE = dict(
    principle="각 틀의 두 홈은 곧고, 홈 사이의 각은 굳어 있어 늘 같아요. 두 핀은 뒤판에 박혀 움직이지 않아요. "
              "그래서 틀을 어떻게 밀어도 꼭짓점에서 두 꼬치를 바라보는 각이 늘 같아요. 그런 점들을 이으면 원의 한 부분(원호)이 돼요. 여기서 두 핀은 호 본에 선 둥근 기둥이고, 기둥 속의 꼬치가 뒤판에 박혀 있어요. 원의 가운데에 컴퍼스를 꽂지 않고도 원호를 그릴 수 있는 까닭이에요.",
    steps=[
        f"이 기계는 눕힌 뒤판에서 써요. 지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 자른 끝을 사포로 다듬고, 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        "눕힌 뒤판에 호 본을 금이 위로 보이게 올려 구멍을 맞춰요. 20 mm 꼬치 2개를 G8, O8 구멍에, 15 mm 꼬치 7개를 G3, K3, O3, I5, M5, D12, R12 구멍에 호 본을 지나 끝까지 눌러 꽂아요.",
        "각 틀을 손잡이가 위로, 꼭짓점이 먼 쪽을 보게 들고 두 홈을 G8 과 O8 의 핀 기둥에 끼워 호 본 위에 얹어요.",
        "넓은 고리 2개를 G8 과 O8 꼬치 끝에 눌러요. 틀이 뻑뻑하지 않게 틀 위에 살짝 띄워요.",
        "손잡이나 틀의 아무 곳을 잡고 왼쪽과 오른쪽으로 밀어요. 홈 끝에 핀이 닿으면 멈춰요. 꼭짓점 구멍 속에 호 본의 둥근 금이 늘 보이는지 살펴봐요.",
    ],
    ask=["꼭짓점이 지나는 길은 곧은 선일까요, 둥근 선일까요? 홈은 곧은데 왜 그런 길이 생길까요?",
         "두 핀을 더 멀리 세우거나 각을 더 벌리면 원호는 더 납작해질까요, 더 볼록해질까요?"],
    simplify=[
        "원본 그림의 사이클로그래프는 비스듬한 자 두 개를 꼭짓점에서 겹쳐 고정하고, 두 자의 가장자리를 핀에 대고 밀어요. 여기서는 떨어지지 않게 가장자리 대신 곧은 홈에 핀을 꿰었고, 두 자를 한 몸으로 뽑아요.",
        "원본의 셋째 자(두 자를 가로지르는 버팀 자)는 뺐어요. 그 버팀 자 가운데를 밀면 홈이 핀에 물려 안 움직일 수 있어서예요. 손잡이는 물리지 않는 꼭짓점 바로 뒤에 두었어요.",
        "원본은 꼭짓점에 연필을 끼워 종이에 그려요. 여기서는 연필 대신 꼭짓점의 보는 구멍으로 호 본에 새긴 원호를 견줘요.",
        "호 본의 둥근 금은 틀에 닿지 않아요. 틀을 이끄는 것은 곧은 홈 둘과 핀 둘뿐이에요.",
        "원본은 종이를 내려다본 그림이라 눕힌 뒤판에 놓았어요. 꼭짓점이 가는 폭은 원본 모델(50도)보다 좁은 35도씩이에요. 더 넓히면 핀에 걸리는 힘이 너무 커져요.",
    ],
    note="이 번호는 눕힌 뒤판에서 써요. 손잡이를 잡고 밀면 가장 잘 움직여요. 호 본과 각 틀은 눕힌 채 뽑아요. 홈이 뻑뻑하면 사포로 조금 넓히고 연필심 가루를 묻혀요. 틀 끝을 위에서 세게 누르지 않아요.",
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
    dict(file="403-plate.stl", label="호 본(원호와 현과 화살을 새기고 핀 기둥 둘이 선 판)", count=1, make=lambda: flat_print(plate_solid()), pose="눕힌 채 금이 위를 보게 뽑아요"),
    dict(file="403-frame.stl", label="각 틀(두 비스듬한 자와 손잡이 한 몸)", count=1, make=lambda: flat_print(frame_local()), pose="눕힌 채 손잡이가 위로 서게 뽑아요"),
    dict(file="403-cap.stl", label="넓은 고리(틀이 들리지 않게)", count=2, make=lambda: flat_print(K.prism(cap_plan(), 0.0, Z_RING1 - Z_RING0)), pose="눕혀 둘을 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    on = [K.hole(h) for h in PIV] == [P1, P2] and [K.hole(h) for h in HOLDS] == list(HOLD_XY)
    edge = min(plate_outline().exterior.distance(Point(*p)) for p in (P1, P2, *HOLD_XY)) - K.FIT_D / 2
    bb = [at_pose(frame_outline(), th).bounds for th in THS] + [plate_outline().bounds]
    ext = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BOARD_Y[0] and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 움직이는 것 모두 뒤판 안", on and edge >= K.MIN_WALL and inside,
             f"구멍 {', '.join([*PIV, *HOLDS])}. 호 본 구멍 둘레 살 {edge:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    ths = np.linspace(TH_LO, TH_HI, 81)
    off, ang, rad = 0.0, 0.0, 0.0
    svals = []
    for th in ths:
        for p, e in ((P1, E1), (P2, E2)):
            q = local(p, float(th))
            off = max(off, abs(cross(e, q)))
            svals.append(float(np.dot(q, e)))
        a = apex(float(th))
        v1, v2 = np.subtract(P1, a), np.subtract(P2, a)
        ang = max(ang, abs(math.degrees(math.acos(float(v1 @ v2 / np.linalg.norm(v1) / np.linalg.norm(v2)))) - 2 * math.degrees(HALF)))
        rad = max(rad, abs(math.dist(a, OC) - R))
    rows.add("요점 첫째: 두 홈이 두 핀에 늘 걸리고 꼭짓점 각이 같아 꼭짓점은 원호 위를 감", off < 1e-9 and ang < 1e-9 and rad < 1e-9,
             f"81자세에서 핀이 홈 가운데 줄에서 벗어남 {off:.1g} mm, 꼭짓점 각 {2 * math.degrees(HALF):.2f}도와의 차 {ang:.1g}도, 원(반지름 {R:.2f})에서 벗어남 {rad:.1g} mm. 핀 사이 {CH:g}, 원호 높이 {VS:g} mm")
    ok_s = min(svals) >= S0 - 1e-6 and max(svals) <= S1 + 1e-6 and S0 - SLOT_W / 2 - SINK_D / 2 >= K.MIN_WALL and SB + AW / 2 - S1 - SLOT_W / 2 >= K.MIN_WALL and math.hypot(*KNOB) - 9.5 < AW
    rows.add("홈: 핀은 홈 두 끝 사이, 홈 끝과 보는 구멍·틀 끝 사이에 살이 있음", ok_s,
             f"꼭짓점에서 핀까지 {min(svals):.1f}에서 {max(svals):.1f} mm, 홈 끝 {S0:.1f}, {S1:.1f} mm. 홈 폭 {SLOT_W:g}, 핀 기둥 {PIN_D:g}")
    swept = [abs(a[0] - apex(90)[0]) for a in (apex(TH_LO), apex(TH_HI))]
    groove = marks()
    seen_line = min(groove.intersection(Point(*apex(float(th))).buffer(SIGHT / 2)).area for th in ths)
    rows.add("요점 둘째: 꼭짓점 보는 구멍 속에 호 본의 원호 금이 끝에서 끝까지 늘 있음", seen_line >= 10.0,
             f"81자세에서 구멍 속 금의 넓이가 가장 작을 때 {seen_line:.1f} 제곱 mm. 꼭짓점이 좌우로 {swept[0]:.1f} mm 씩 오감, 기울기는 좌우 {TRAVEL / 2:g}도")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(TH_LO, TH_HI, 33)])
    rows.add("입체 겹침 0(각 틀, 호 본과 핀 기둥, 꼬치, 넓은 고리, 두 홈 끝 사이)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    pins = [plate_solid()]
    hit = [float(sum((frame_solid(th) ^ p).volume() for p in pins)) for th in (TH_HI + 1.5, TH_LO - 1.5)]
    back = [float(sum((frame_solid(th) ^ p).volume() for p in pins)) for th in (TH_HI - 0.5, TH_LO + 0.5)]
    rows.add("멈춤: 두 끝에서 홈 끝이 핀에 막히고, 되밀면 바로 풀림", min(hit) > 0.3 and max(back) <= X.TOL_V,
             f"1.5도 더 가면 {hit[0]:.1f}, {hit[1]:.1f} 세제곱 mm 막힘, 0.5도 되돌리면 {max(back):.3f}")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 3), "whole_pin().run(0, 1)", "hand_table()", "lock_table()", *[f"fe_run({i})" for i in range(6)]],
                        groups=[tuple(f"fe_run({i})" for i in range(6))])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 3)]), "손가락 끼임, 각 틀을 밀 때: 뒤판, 호 본, 각 틀, 손잡이, 핀과 고리, 붙드는 꼬치")
    w = whole_pin().merge([J["whole_pin().run(0, 1)"]])
    print(f"    참고(틀과 제 꼬치·고리를 통째로): {w['ok']} {w['text']}", file=sys.stderr)
    rows.add("뺀 짝(각 틀과 홈에 꿴 핀·넓은 고리)을 통째로 넣어도 끼임 한도 아래", w["ok"], f"지름 16 에서 {w['F16']:.1f}, 가는 손가락 {w['F10']:.1f} 뉴턴(한도 {X.PINCH_LIM:.1f})")
    ht = J["hand_table()"]
    rows.add(*X.hand_row(ht, "손 힘(홈과 꼬치의 마찰, 틀 밑의 마찰, 1 뉴턴 짐)"))
    lt = J["lock_table()"]
    rows.add(*X.lock_row({"손잡이": lt["손잡이"]}, "안 끼임(손잡이를 밀 때, 두 홈 끝 자세 포함)"))
    any_c, any_v = min(lt["각 틀 어디든"].items(), key=lambda q: q[1])
    rows.add("틀의 아무 곳을 밀어도: 마찰 계수 0.5 에서 안 물림(참고로 물리기 시작하는 마찰 계수도 적음)", any_v >= 0.5,
             f"각 틀 둘레 어디를 밀어도 마찰 계수 {any_v:.2f} 까지 안 물림({any_c}). 손잡이 기준의 {X.LOCK_NEED:.3f} 에는 못 미침: 변의 맨 끝을 밀 때이고, 대나무와 플라스틱의 마찰 0.2에서 0.4 보다는 큼")
    top = stop_cases()[0]
    pin_f = top[0]
    arm = (Z_F0 + Z_F1) / 2 - PT
    z_pin = X.post_stress(pin_f * arm, PIN_D / 2, K.FIT_D / 2)
    z_base = X.beta_post(pin_f * arm, PIN_D / 2, PT)
    z_hole = pin_f / (PIN_D * FT)
    z_knob = X.HOLD * (KNOB_TOP - Z_F1) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    over = overhang_span()
    z_down = X.HOLD * over / X.slab((AW - SLOT_W) / 2, FT) / 2
    names = list(fe_cases())
    fe = [(f"각 틀 평면({names[i]}을 50 뉴턴으로 밂)", J[f"fe_run({i})"]) for i in range(6)]
    rows.stress([("핀 기둥 뿌리(가장 센 핀 힘 " + f"{pin_f:.0f} 뉴턴, 호 본 윗면에서 {arm:g} mm. 속의 꼬치는 셈에 안 넣음)", z_pin, X.LIM_X), ("핀 뿌리의 호 본 굽힘", z_base, X.LIM_P), ("홈 벽 눌림", z_hole, X.LIM_P),
                 ("손잡이 뿌리(앞 끝에서 밂)", z_knob, X.LIM_X), (f"틀 끝을 위에서 누름(호 본 밖 {over:.0f} mm, 홈 양옆 살 둘)", z_down, X.LIM_P), *fe],
                note="한 손 힘 전부를 틀에, 핀 힘은 홈 끝에서 50 뉴턴을 10도마다 틀 둘레 어디든 밀어 가장 큰 것")
    pegs = [P1, P2, *HOLD_XY]
    foot = plate_outline()
    pmax = [[((float(q[0]), float(q[1]), (Z_F0 + Z_F1) / 2), (-float(f[0]), -float(f[1]), 0.0)) for q, f in c[4]] for c in stop_cases()[:40]]
    pull = X.anchor_pull(foot, pegs, {"핀 꼬치 끝(틀을 들어 올림)": [(*P1, Z_P[1]), (*P2, Z_P[1])]}, more={"틀이 핀을 미는 힘": pmax})
    rows.pegs(pull, len(pegs))
    up = (0.0, 0.0, 1.0)
    built = [board_solid()]
    path = X.assembly(built, [("호 본", plate_solid(), up, 20.0)])
    built.append(plate_solid())
    fs = fixed_sticks()
    first = [(n_, fs[n_], up, 30.0) for n_ in fs]
    path += X.assembly(built, first)
    built += [q[1] for q in first]
    path += X.assembly(built, [("각 틀", frame_solid(90.0), up, 30.0), ("왼쪽 넓은 고리", ring_at(P1), up, 15.0), ("오른쪽 넓은 고리", ring_at(P2), up, 15.0)])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    eye = tuple(np.array([0.0, 90.0, Z_F1]) + np.array([0.0, -(2.30 - 0.25), 3.55 - 0.24]) * 100.0)
    items = {
        "꼭짓점 구멍 둘레": lambda th: [(apex(th)[0] + 5.5 * math.cos(a), apex(th)[1] + 5.5 * math.sin(a), Z_F1 + 0.05) for a in np.linspace(0, 2 * math.pi, 16)],
        "두 변": lambda th: [(*world((along(e, s)[0], along(e, s)[1] + 7.0), th), Z_F1 + 0.05) for e in (E1, E2) for s in np.linspace(10, 75, 12)],
        "두 핀": lambda th: [(p[0] + 5.0 * math.cos(a), p[1] + 5.0 * math.sin(a), Z_RING1 + 0.05) for p in (P1, P2) for a in np.linspace(0, 2 * math.pi, 8)],
        "보는 구멍 속의 원호 금": lambda th: [(*apex(float(a)), PT - GD + 0.05) for a in np.linspace(th - 3.0, th + 3.0, 9)],
    }
    got = X.seen(items, lambda th: [frame_solid(th), plate_solid(), *fixed_sticks().values(), ring_at(P1), ring_at(P2)], [float(v) for v in np.linspace(TH_LO, TH_HI, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_P[1] <= 40 and not RINGS
             and Z_P[1] >= Z_RING1 and Z_H[1] >= PT, f"{CUT_TXT}. 앞 끝 높이 걸리는 꼬치 {Z_P[1]:g}, 붙드는 꼬치 {Z_H[1]:g} mm, 넓은 고리 윗면 {Z_RING1:g} mm(뽑는 부품)")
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
    ok = not wrong and used == want and 4 <= len(Tx) <= 7 and hset == set([*PIV, *HOLDS])
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def plate_fig(f, op=0.9):
    f.printed(plate_outline(), op)
    f.path(marks(), "#1d4ed8", "#1d4ed8", 0.5)


def frame_fig(f, th, fill="#fbbf24"):
    f.path(at_pose(frame_plan(), th), fill, "#92400e", 1.2)
    f.path(Point(*world(KNOB, th)).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)


def pin_fig(f):
    for q in (P1, P2):
        f.path(Point(*q).buffer(CAP_D / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*q, name="")
    for q in HOLD_XY:
        f.skewer_end(*q, name="")


def draw_assembly():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.at(590, 840, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(plate_outline(), "#eef1f5", "#64748b", 1.2)
    f.path(marks(), "#1d4ed8", "#1d4ed8", 0.5)
    th = 112.0
    f.path(at_pose(frame_outline(), TH_LO), "none", "#64748b", 1.0)
    frame_fig(f, th)
    f.path(marks().intersection(Point(*apex(th)).buffer(SIGHT / 2)), "#1d4ed8", "#1d4ed8", 0.5)
    pin_fig(f)
    for h in PIV:
        x, y = K.hole(h)
        f.text(x, y - 11.0, h, "hn")
    for h in HOLDS:
        x, y = K.hole(h)
        f.text(x, y + 8.0, h, "hn")
    f.label(*apex(th), -66, 148, "꼭짓점 보는 구멍", "end", "s")
    f.label(*world(KNOB, th), -40, 164, "손잡이", "end", "s")
    f.label(*world((along(E2, 30)[0] + 8.5 * math.cos(HALF), along(E2, 30)[1] + 8.5 * math.sin(HALF)), th), 34, 150, "각 틀(곧은 홈 둘)", "start", "s")
    f.label(*P2, 66, 56, "현의 끝 핀과 넓은 고리", "start", "s")
    f.label(-8.0, YC, -8, 72, "새긴 현·화살·원호(호 본)", "start", "s")
    f.text(10, 6, "회색 선 = 오른쪽 끝까지 밀었을 때. 파란 금 = 호 본에 새긴 원호와 현과 화살.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm). 조립할 때는 뒤판을 눕혀요", "h", "start", px=True)

    def holes(pts, d=K.FIT_D):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(590, 540, 3.2)
    f.text(590, 70, f"호 본(두께 {PT:g}, 금 깊이 {GD:g})", "t", "middle", px=True)
    plate_fig(f, 1.0)
    holes([P1, P2, *HOLD_XY])
    for q in (P1, P2):
        f.path(Point(*q).buffer(PIN_D / 2, 32).difference(Point(*q).buffer(K.FIT_D / 2, 32)), "#fbbf24", "#92400e", 1.0)
    f.dimension(P1[0], P1[1] - 9, P2[0], P2[1] - 9, f"{CH:g}(핀 사이), 핀 기둥 지름 {PIN_D:g}", (0, 14))
    f.dimension(-PLATE_X, PLATE_Y0 - 5, PLATE_X, PLATE_Y0 - 5, f"{2 * PLATE_X:g}", (0, 14))
    f.at(590, 640, 3.2)
    f.text(590, 505, f"각 틀(두께 {FT:g}, 손잡이 높이 {KNOB_TOP - Z_F0:g}, 두 홈 사이 {2 * math.degrees(HALF):.0f}도)", "t", "middle", px=True)
    f.printed(frame_plan(), 1.0)
    f.path(Point(*KNOB).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.path(Point(0, 0).buffer(SINK_D / 2, 32).difference(Point(0, 0).buffer(SIGHT / 2, 32)), "#fde68a", "#b45309", 0.8)
    x0, _, x1, _ = frame_outline().bounds
    f.dimension(x0, -SB * math.cos(HALF) - 16, x1, -SB * math.cos(HALF) - 16, f"{x1 - x0:.0f}", (0, 14))
    K.notes(f, 830, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    pins = unary_union([Point(*p).buffer(CAP_D / 2, 24) for p in (P1, P2)])
    posts = unary_union([Point(*p).buffer(PIN_D / 2, 24) for p in (P1, P2)])
    base = plate_outline().difference(marks())
    frame = unary_union([at_pose(frame_plan(), 90.0), Point(*world(KNOB, 90.0)).buffer(KNOB_R, 32)])
    sk = [*PIV, *HOLDS]
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[base, posts], sk=sk, text=[(0, 153, "G8·O8 은 20 mm, 나머지 일곱은 15 mm")]),
        dict(cap=Tx[2], old=[base, posts], sk_old=sk, new=[frame], text=[(45, 153, "두 홈을 두 핀에")]),
        dict(cap=Tx[3], old=[base, frame], sk_old=sk, new=[pins], text=[(45, 153, "넓은 고리 둘")]),
        dict(cap=Tx[4], old=[base, frame], sk_old=sk, arrows=[(-10, 130, -45, 120), (10, 130, 45, 120)], text=[(45, 153, "좌우로 밀기")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"403-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    return dict(turn=0, view=dict(az=-12, el=20, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("plate", plate_solid()), *[sk(SK_P, h, fs[f"꼬치 {h}"]) for h in PIV], *[sk(SK_H, h, fs[f"꼬치 {h}"]) for h in HOLDS]]),
        dict(text=Tx[2], add=[pr("frame", frame_solid(90.0))]),
        dict(text=Tx[3], add=[pr("cap", ring_at(P1)), pr("cap", ring_at(P2))]),
        dict(text=Tx[4], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
