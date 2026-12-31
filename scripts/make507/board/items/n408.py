# 408 원점 모으기 자(센트로리니어드) — 출력만으로 만들기
# 굳은 틀(두 다리 + 날이 한 몸, 다리 사이 150도)의 두 곧은 홈에 붙박이 핀 둘을 꿰어 밀면,
# 관절(두 홈 줄이 만나는 점)은 두 핀을 지나는 원 위를 가고 틀은 그 반만큼 기울어,
# 날의 그리는 가장자리(먼 쪽 변, 관절을 지남)의 연장선이 늘 뒤판 왼쪽 밖의 한 점(먼 점)을 지난다.
# 403(원호 그리는 자)은 꼭짓점의 길(원호)을 보는 기계이고, 여기서는 날의 방향이 한 점으로 모이는 것을 본다:
# 받침판에 그 먼 점을 향한 금 다섯 줄을 새겨, 다섯 자리에서 날 가장자리가 금에 딱 겹치는지 견준다.
# 원본의 다리(등을 핀에 대기만 함)는 떨어지지 않게 홈으로 바꿨다. 핀은 받침판과 한 몸인 지름 10 기둥이고 속의 꼬치가 뒤판에 박힌다.
# 원본: src/mm507/models/m408.ts, 설계표 docs/mm507-sheets/408.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0). th = 원 가운데에서 본 관절의 각(도, 0 이 가운데).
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

NO = 408
NAME = "원점 모으기 자(센트로리니어드)"
MODEL = "m408"

# ═════════════════ 크기와 자리 ═════════════════
CH = 80.0                                             # 두 핀 사이
YC = 90.0                                             # 가운데 줄(뒤판 8 줄)
XP = 0.0                                              # 핀의 x(K 줄)
LEG = 105.0                                           # 다리와 날이 이루는 각(원본 모델 그대로)
GAM = 360.0 - 2 * LEG                                 # 다리 사이 각 150도
R = CH / (2 * math.sin(math.radians(GAM)))            # 원의 반지름 80
OC = (XP - R * math.cos(math.radians(180.0 - GAM)), YC)
VP = (OC[0] - R, YC)                                  # 먼 점
P1, P2 = (XP, YC - CH / 2), (XP, YC + CH / 2)         # 가까운 쪽, 먼 쪽 핀
TRAVEL = 11.0                                         # 관절이 가운데에서 가는 각(원본 12도. 홈 끝 벽을 두껍게 하고도 뒤판 안에 들게 1도 줄임). 날 기울기는 그 반
TH_LO, TH_HI = -TRAVEL, TRAVEL
S0 = 2 * R * math.sin(math.radians(180.0 - GAM - TRAVEL) / 2)     # 관절에서 핀까지: 가장 가까울 때
S1 = 2 * R * math.sin(math.radians(180.0 - GAM + TRAVEL) / 2)     # 가장 멀 때
E1 = (math.cos(math.radians(LEG)), -math.sin(math.radians(LEG)))  # 가까운 다리(P1 쪽) 방향
E2 = (math.cos(math.radians(LEG)), math.sin(math.radians(LEG)))   # 먼 다리(P2 쪽)

PT = 3.0                                              # 받침판 두께
GD, GW = 1.0, 1.2                                     # 금 깊이, 폭
FT = 10.0                                             # 틀 두께(날 끝을 50 N 으로 밀 때 8 mm 로는 모자람)
Z_F0, Z_F1 = PT, PT + FT
AW = 22.0                                             # 다리 폭
BL, BW = 95.0, 24.0                                   # 날 길이(관절에서), 폭
PIN_D = 10.0
SLOT_W = PIN_D + (K.TURN_D - K.SKEWER_D)
SE = S1 + SLOT_W / 2 + 8.0                            # 다리 끝(관절에서). 홈 끝 벽 8(날 끝을 밀 때 여기가 가장 힘을 받음)
CAP_D = 16.0
KNOB = (0.0, -3.0)                                    # 손잡이: 관절 위
KNOB_R, KNOB_TOP = 7.0, 40.0
Z_RING0, Z_RING1 = Z_F1 + 0.3, Z_F1 + 2.3
SK_P, SK_H = 25, 15
Z_P = (-K.BOARD_T, -K.BOARD_T + SK_P)
Z_H = (-K.BOARD_T, -K.BOARD_T + SK_H)

PLATE = (-108.0, 12.0, 113.0, 168.0)                  # 받침판(y 는 바닥판 윗면 8 위)
FAN = ((-TRAVEL / 2, -105.0), (-TRAVEL / 4, -80.0), (0.0, -105.0), (TRAVEL / 4, -80.0), (TRAVEL / 2, -105.0))   # (날 기울기, 금이 시작하는 x). 안쪽 금은 살이 남게 늦게 시작
FAN_X1 = 110.0

PIV = ("K4", "K12")
HOLDS = ("B3", "F3", "B13", "F13", "R1", "U1", "R14", "U14")
HOLD_XY = tuple(K.hole(h) for h in HOLDS)
RINGS = {}
BUY = []
SKEWERS = [dict(len=SK_P, count=2, use="핀 기둥 속을 지나 뒤판에 박히는 꼬치", at=list(PIV)),
           dict(len=SK_H, count=len(HOLDS), use="받침판 붙들기", at=list(HOLDS))]


# ═════════════════ 자세 ═════════════════
def apex(th):
    t = math.radians(th)
    return (OC[0] + R * math.cos(t), OC[1] + R * math.sin(t))


def tilt(th):
    return th / 2


def world(p, th):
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
    arms = [LineString([(0.0, 0.0), along(e, SE)]).buffer(AW / 2, cap_style="flat").buffer(-9.0).buffer(9.0, 16) for e in (E1, E2)]      # 끝 모서리를 둥글게: 바닥판 윗면(8)과 뒤판 먼 끝 안
    blade = unary_union([rr(0.0, -BW, BL, 0.0), box(0.0, -BW, 10.0, 0.0)])
    head = Point(0.0, 0.0).buffer(AW / 2, 48)
    return unary_union([*arms, blade, head]).buffer(10.0, 32).buffer(-10.0, 32)      # 다리와 날 사이 안쪽 모서리를 둥글게


@lru_cache(None)
def frame_plan():
    return frame_outline().difference(unary_union([slot_plan(E1), slot_plan(E2)]))


def at_pose(g, th):
    return affinity.translate(affinity.rotate(g, tilt(th), origin=(0, 0)), *apex(th))


def plate_outline():
    return rr(*PLATE, 6.0)


def fan_line(beta, x0, x1=FAN_X1):
    k = math.tan(math.radians(beta))
    return LineString([(x0, YC + (x0 - VP[0]) * k), (x1, YC + (x1 - VP[0]) * k)])


def marks():
    """받침판 윗면의 금: 먼 점을 향한 다섯 줄"""
    return unary_union([fan_line(b, x0).buffer(GW / 2, 8) for b, x0 in FAN])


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
    top = KNOB_TOP - Z_F0
    prof = [(0.0, FT - 0.5), (KNOB_R, FT - 0.5), (KNOB_R, top - 1.0), (KNOB_R - 1.0, top), (0.0, top)]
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
    return {"뒤판": board_solid(), "받침판": plate_solid(), **fixed_sticks(), "가까운 쪽 고리": ring_at(P1), "먼 쪽 고리": ring_at(P2)}


def movers(th):
    return {"틀": frame_solid(th)}


# ═════════════════ 셈: 힘의 평형 ═════════════════
def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def slots_at(th):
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


def push_model(hand_local, th, sense, dev, mu, load=1.0, mass=0.075):
    """틀의 점을 그 점이 가는 쪽에서 dev 도 비스듬히 밀어 천천히 움직이는 데 드는 힘 N(못 움직이면 inf)"""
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
                slide = 1.0 if float(velocity(p, th) @ e) * sense > 0 else -1.0
                f = n * s - mu * slide * e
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
    """손이 잡을 수 있는 틀 위의 점(제 좌표): 둘레 6 mm 마다, 관절, 손잡이"""
    pts = [(0.0, 0.0), KNOB]
    g = frame_outline()
    for s in np.arange(0.0, g.exterior.length, 6.0):
        q = g.exterior.interpolate(s)
        pts.append((q.x, q.y))
    return pts


DEVS = (-15.0, 0.0, 15.0)
THS = tuple(float(v) for v in np.linspace(TH_LO, TH_HI, 17))


def way(s, d):
    return f"{'가까운 쪽' if s < 0 else '먼 쪽'}으로 {d:g}도"


def hand_table():
    out = {}
    for who, pts in (("손잡이", [KNOB]), ("틀 어디든", grid_points())):
        out[who] = {mu: {way(s, d): min(999.0, max(push_model(p, th, s, d, mu) for p in pts for th in THS)) for s in (-1, 1) for d in DEVS} for mu in (0.2, 0.3, 0.5)}
    return out


def lock_table():
    ths = THS[::4]
    out = {}
    for who, pts in (("손잡이", [KNOB]), ("틀 어디든", grid_points()[::2])):
        tab = {}
        for s in (-1, 1):
            for d in DEVS:
                ok = lambda mu: all(math.isfinite(push_model(p, th, s, d, mu, load=0.01, mass=0.0)) for p in pts for th in ths)   # noqa: E731,B023
                tab[way(s, d)] = X.first_lock(ok, top=2.0, step=0.1)
        out[who] = tab
    return out


def reactions(hand_local, th, F, stop):
    """홈 끝에 닿은 자세(th)에서 틀의 점을 F(세계, N)로 밀 때 꼬치 둘이 틀에 주는 힘. 끝막이가 당기게 되면 None"""
    h = np.array(world(hand_local, th))
    S = slots_at(th)
    p, e, _ = S[stop]
    s_here = math.hypot(*local((float(p[0]), float(p[1])), th))
    inward = -e if s_here < (S0 + S1) / 2 else e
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


def fe_spots():
    n1 = (-E1[1], E1[0])                                  # 가까운 다리의 옆
    end = lambda e: along(e, SE)                          # noqa: E731
    return {"날 끝": (BL, -BW / 2), "날 가운데": (BL / 2, -BW), "가까운 다리 끝": end(E1), "먼 다리 끝": end(E2),
            "관절 옆": (-AW / 2, 0.0), "가까운 다리 옆": (along(E1, 45)[0] + n1[0] * AW / 2 * (1 if n1[0] < 0 else -1), along(E1, 45)[1] + n1[1] * AW / 2 * (1 if n1[0] < 0 else -1))}


@lru_cache(None)
def fe_cases():
    out = {}
    for nm, p in fe_spots().items():
        best = None
        for th in (TH_LO, TH_HI):
            for a in range(0, 360, 15):
                F = X.HOLD * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))])
                for stop in (0, 1):
                    r = reactions(p, th, F, stop)
                    if r is None:
                        continue
                    h = np.array(world(p, th))
                    score = max(float(np.linalg.norm(f)) * float(np.linalg.norm(q - h)) for q, f in r)
                    if best is None or score > best[0]:
                        best = (score, th, p, F, r)
        out[nm] = best
    return out


def fe_run(i):
    nm, (_, th, p, F, r) = list(fe_cases().items())[i]
    g = math.radians(tilt(th))
    rot = lambda v: (float(math.cos(g) * v[0] + math.sin(g) * v[1]), float(-math.sin(g) * v[0] + math.cos(g) * v[1]))     # noqa: E731
    loads = [("edge", p, rot(F), 6.0)]
    for q, f in r:
        lq = local((float(q[0]), float(q[1])), th)
        e = E2 if lq[1] > 0 else E1
        n = np.array([-e[1], e[0]])
        fl = np.array(rot(f))
        sn = float(fl @ n)
        wall = np.array(lq) - math.copysign(SLOT_W / 2, sn) * n if abs(sn) > 1e-9 else np.array(lq)
        se = float(fl @ np.array(e))
        if abs(sn) > 0.05:
            loads.append(("edge", (float(wall[0]), float(wall[1])), tuple((sn * n).tolist()), 2.5))
        if abs(se) > 0.05:
            near = math.hypot(*lq) < (S0 + S1) / 2
            end = along(e, S0 if near else S1)
            sign = -1.0 if near else 1.0
            at = (end[0] + sign * e[0] * SLOT_W / 2, end[1] + sign * e[1] * SLOT_W / 2)
            loads.append(("edge", at, (float(se * e[0]), float(se * e[1])), 2.5))
    return X.plane_fe(frame_plan(), loads, [], FT, cells=2500)


def overhang_span():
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
           "받침판": ("fix", fat(plate_outline()), PT),
           "틀": ("a", fat(frame_plan()), Z_F1),
           "손잡이": ("a", disc(KNOB, 2 * KNOB_R), KNOB_TOP)}
    for nm, p in (("가까운 쪽 핀과 넓은 고리", P1), ("먼 쪽 핀과 넓은 고리", P2)):
        out[nm] = ("fix", disc(p, CAP_D), Z_P[1])
    for h in HOLDS:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_H[1])
    return out


def pose_of(th, e):
    return {"a": (tilt(th), apex(th))}


def slide_path():
    return X.Path("틀의 어디든 잡고 밀어 오가기", pose_of, TH_LO, TH_HI, "swing",
                  hand=[("a", (0.0, 0.0)), ("a", KNOB), ("a", (BL, 0.0)), ("a", along(E1, SE)), ("a", along(E2, SE))],
                  same="꼬치 자리와 홈의 방향은 윤곽 오차에 안 바뀜")


def pinch_plays():
    g = 0.2
    return {"a": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, TH_LO), TH_HI)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [slide_path()], plays=pinch_plays(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"25 mm 2개, 15 mm {len(HOLDS)}개"
FAR_MM = K.BOARD_X[0] - VP[0]                          # 먼 점이 뒤판 왼쪽 끝에서 나간 거리
GUIDE = dict(
    principle="두 다리와 날은 한 몸이라 사이의 각이 늘 같아요. 다리의 곧은 홈 둘은 뒤판에 박힌 두 핀에 걸려 있어요. "
              "그래서 틀을 밀면 두 홈이 만나는 관절은 두 핀을 지나는 큰 원의 한 부분을 따라가고, 날은 조금씩 기울어요. "
              "이때 날의 먼 쪽 가장자리를 왼쪽으로 곧게 늘인 선은 늘 같은 한 점을 지나요. "
              "그 점은 뒤판 왼쪽 밖에 있어요. 그 점이 종이 밖에 있어도 그 점을 향하는 선을 그을 수 있는 까닭이에요.",
    steps=[
        f"눕힌 뒤판에서 써요. 지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬고, 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        "받침판을 금이 위로, 금이 좁아지는 쪽이 왼쪽으로 가게 올려 구멍을 맞춰요. 25 mm 꼬치 2개를 K4, K12 구멍에, 15 mm 꼬치 8개를 B3, F3, B13, F13, R1, U1, R14, U14 구멍에 끝까지 눌러 꽂아요.",
        "틀을 손잡이가 위로, 날이 오른쪽으로 가게 들고 두 홈을 K4 와 K12 의 핀 기둥에 끼워 받침판 위에 얹어요.",
        "넓은 고리 2개를 K4 와 K12 꼬치 끝에 눌러요. 틀이 뻑뻑하지 않게 틀 위에 살짝 띄워요.",
        "손잡이를 잡고 먼 쪽과 가까운 쪽으로 밀어요. 날의 먼 쪽 가장자리가 새긴 금 다섯 줄에 차례로 딱 겹치는지 살펴봐요.",
    ],
    ask=["날이 다섯 금에 겹칠 때, 그 다섯 줄은 왼쪽으로 갈수록 서로 가까워질까요, 멀어질까요?",
         f"자를 금에 대고 왼쪽으로 늘여 보아요. 다섯 줄은 어디에서 만날까요? 뒤판 왼쪽 끝에서 얼마나 더 나간 곳인가요?"],
    simplify=[
        "원본은 두 다리의 바깥 가장자리를 핀에 대기만 해요. 여기서는 떨어지지 않게 다리에 곧은 홈을 내어 핀을 꿰었어요.",
        "원본은 다리의 각을 나사로 바꿔 맞춰요. 여기서는 두 다리와 날을 한 몸으로 뽑아서 모이는 점이 하나로 정해져 있어요.",
        "원본은 날을 따라 연필로 선을 그어요. 여기서는 연필 대신 받침판에 미리 새긴 금과 날 가장자리를 견줘요.",
        f"먼 점은 뒤판 왼쪽 끝에서 약 {FAR_MM:.0f} mm 더 나간 곳이라 뒤판 위에는 없어요. 진짜 그림에서는 훨씬 더 먼 점에도 써요.",
        "원본은 종이를 내려다본 그림이라 눕힌 뒤판에 놓았어요.",
    ],
    note="이 번호는 눕힌 뒤판에서 써요. 손잡이를 잡고 밀면 가장 잘 움직여요. 받침판과 틀은 눕힌 채 뽑아요. 홈이 뻑뻑하면 사포로 조금 넓히고 연필심 가루를 묻혀요. 날 끝을 들어 올리지 않아요.",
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
    dict(file="408-plate.stl", label="받침판(먼 점을 향한 금 다섯 줄을 새기고 핀 기둥 둘이 선 판)", count=1, make=lambda: flat_print(plate_solid()), pose="눕힌 채 금이 위를 보게 뽑아요"),
    dict(file="408-frame.stl", label="틀(두 다리와 날과 손잡이 한 몸)", count=1, make=lambda: flat_print(frame_local()), pose="눕힌 채 손잡이가 위로 서게 뽑아요"),
    dict(file="408-cap.stl", label="넓은 고리(틀이 들리지 않게)", count=2, make=lambda: flat_print(K.prism(cap_plan(), 0.0, Z_RING1 - Z_RING0)), pose="눕혀 둘을 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    on = [K.hole(h) for h in PIV] == [P1, P2]
    edge = min(plate_outline().exterior.distance(Point(*p)) for p in (P1, P2, *HOLD_XY)) - K.FIT_D / 2
    bb = [at_pose(frame_outline(), th).bounds for th in THS] + [plate_outline().bounds]
    ext = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BASE_TOP and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 모두 뒤판 안이고 바닥판 윗면보다 먼 쪽", on and edge >= K.MIN_WALL and inside,
             f"구멍 {', '.join([*PIV, *HOLDS])}. 받침판 구멍 둘레 살 {edge:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    ths = np.linspace(TH_LO, TH_HI, 81)
    off, ang, rad, miss, svals = 0.0, 0.0, 0.0, 0.0, []
    for th in ths:
        for p, e in ((P1, E1), (P2, E2)):
            q = local(p, float(th))
            off = max(off, abs(cross(e, q)))
            svals.append(float(np.dot(q, e)))
        a = apex(float(th))
        v1, v2 = np.subtract(P1, a), np.subtract(P2, a)
        ang = max(ang, abs(math.degrees(math.acos(float(v1 @ v2 / np.linalg.norm(v1) / np.linalg.norm(v2)))) - GAM))
        rad = max(rad, abs(math.dist(a, OC) - R))
        g = math.radians(tilt(float(th)))
        miss = max(miss, abs(cross((math.cos(g), math.sin(g)), (VP[0] - a[0], VP[1] - a[1]))))
    rows.add("요점 첫째: 두 홈이 두 핀에 늘 걸리고 다리 사이 각이 같아 관절은 원 위를 감", off < 1e-9 and ang < 1e-9 and rad < 1e-9,
             f"81자세에서 핀이 홈 가운데 줄에서 벗어남 {off:.1g} mm, 관절에서 두 핀을 보는 각 {GAM:.0f}도와의 차 {ang:.1g}도, 원(반지름 {R:.1f})에서 벗어남 {rad:.1g} mm. 핀 사이 {CH:g} mm")
    rows.add("요점 둘째: 날의 그리는 가장자리 연장선이 늘 같은 먼 점을 지나고, 그 점은 뒤판 밖", miss < 1e-9 and VP[0] < K.BOARD_X[0] - 20,
             f"81자세에서 가장자리 연장선이 먼 점에서 벗어남 {miss:.1g} mm. 먼 점은 뒤판 왼쪽 끝에서 {FAR_MM:.1f} mm 밖, 날 기울기 좌우 {TRAVEL / 2:g}도")
    # 다섯 자리에서 날 가장자리와 새긴 금이 겹치고, 금의 절반이 날 밖에 드러남
    fit, show = 0.0, []
    for beta, x0 in FAN:
        th = 2 * beta
        ln = fan_line(beta, x0)
        for s in (20.0, BL - 4.0):
            fit = max(fit, ln.distance(Point(*world((s, 0.0), th))))
        part = fan_line(beta, apex(th)[0] + 18.0, apex(th)[0] + BL - 5.0).buffer(GW / 2, cap_style="flat")
        show.append(float(part.difference(at_pose(frame_outline(), th)).area / part.area))
    gaps = [(x0 - VP[0]) * (math.tan(math.radians(TRAVEL / 4))) - GW for _, x0 in FAN if x0 == -80.0]
    rows.add("견줌: 다섯 자리에서 날 가장자리가 새긴 금에 겹치고, 금의 반쪽이 날 밖에 보임", fit < 1e-9 and min(show) >= 0.4 and min(gaps) >= K.MIN_WALL,
             f"어긋남 {fit:.1g} mm, 날 곁 금이 드러나는 몫 가장 작게 {100 * min(show):.0f}퍼센트, 금 사이 살 가장 좁게 {min(gaps):.1f} mm. 다섯 금 가운데 양 끝 둘은 틀이 멈추는 자리")
    ok_s = min(svals) >= S0 - 1e-6 and max(svals) <= S1 + 1e-6 and S0 - SLOT_W / 2 - KNOB_R >= K.MIN_WALL and SE - S1 - SLOT_W / 2 >= K.MIN_WALL and (AW - SLOT_W) / 2 >= K.MIN_WALL
    rows.add("홈: 핀은 홈 두 끝 사이, 홈 끝과 손잡이·다리 끝 사이에 살이 있음", ok_s,
             f"관절에서 핀까지 {min(svals):.1f}에서 {max(svals):.1f} mm, 홈 끝 {S0:.1f}, {S1:.1f} mm. 홈 폭 {SLOT_W:g}, 핀 기둥 {PIN_D:g}")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(TH_LO, TH_HI, 33)])
    rows.add("입체 겹침 0(틀, 받침판과 핀 기둥, 꼬치, 넓은 고리)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    hit = [float((frame_solid(th) ^ plate_solid()).volume()) for th in (TH_HI + 1.5, TH_LO - 1.5)]
    back = [float((frame_solid(th) ^ plate_solid()).volume()) for th in (TH_HI - 0.5, TH_LO + 0.5)]
    rows.add("멈춤: 두 끝에서 홈 끝이 핀에 막히고, 되밀면 바로 풀림", min(hit) > 0.3 and max(back) <= X.TOL_V,
             f"1.5도 더 가면 {hit[0]:.1f}, {hit[1]:.1f} 세제곱 mm 막힘, 0.5도 되돌리면 {max(back):.3f}")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 3), "hand_table()", "lock_table()", *[f"fe_run({i})" for i in range(6)]],
                        groups=[tuple(f"fe_run({i})" for i in range(6))])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 3)]), "손가락 끼임, 틀을 밀 때: 뒤판, 받침판, 틀, 손잡이, 핀과 고리, 붙드는 꼬치(셈 안 한 짝 없음)")
    rows.add(*X.hand_row(J["hand_table()"], "손 힘(홈과 꼬치의 마찰, 틀 밑의 마찰, 1 뉴턴 짐)"))
    lt = J["lock_table()"]
    rows.add(*X.lock_row({"손잡이": lt["손잡이"]}, "안 끼임(손잡이를 밀 때, 두 홈 끝 자세 포함)"))
    any_c, any_v = min(lt["틀 어디든"].items(), key=lambda q: q[1])
    rows.add("틀의 아무 곳을 밀어도: 마찰 계수 0.5 에서 안 물림(참고로 물리기 시작하는 마찰 계수도 적음)", any_v >= 0.5,
             f"틀 둘레 어디를 밀어도 마찰 계수 {any_v:.2f} 까지 안 물림({any_c}). 손잡이 기준은 {X.LOCK_NEED:.3f}")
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
    fe = [(f"틀 평면({names[i]}을 50 뉴턴으로 밂)", J[f"fe_run({i})"]) for i in range(6)]
    rows.stress([(f"핀 기둥 뿌리(가장 센 핀 힘 {pin_f:.0f} 뉴턴, 받침판 윗면에서 {arm:g} mm. 속의 꼬치는 셈에 안 넣음)", z_pin, X.LIM_X), ("핀 뿌리의 받침판 굽힘", z_base, X.LIM_P), ("홈 벽 눌림", z_hole, X.LIM_P),
                 ("손잡이 뿌리(앞 끝에서 밂)", z_knob, X.LIM_X), (f"틀 끝을 위에서 누름(받침판 밖 {over:.1f} mm, 홈 양옆 살 둘)", z_down, X.LIM_P), *fe],
                note="한 손 힘 전부를 틀에, 핀 힘은 홈 끝에서 50 뉴턴을 10도마다 틀 둘레 어디든 밀어 가장 큰 것")
    pegs = [P1, P2, *HOLD_XY]
    pmax = [[((float(q[0]), float(q[1]), (Z_F0 + Z_F1) / 2), (-float(f[0]), -float(f[1]), 0.0)) for q, f in c[4]] for c in stop_cases()[:40]]
    pull = X.anchor_pull(plate_outline(), pegs, {"핀 꼬치 끝(틀을 들어 올림)": [(*P1, Z_P[1]), (*P2, Z_P[1])]}, more={"틀이 핀을 미는 힘": pmax})
    rows.pegs(pull, len(pegs))
    up = (0.0, 0.0, 1.0)
    built = [board_solid()]
    path = X.assembly(built, [("받침판", plate_solid(), up, 20.0)])
    built.append(plate_solid())
    fs = fixed_sticks()
    first = [(n_, fs[n_], up, 30.0) for n_ in fs]
    path += X.assembly(built, first)
    built += [q[1] for q in first]
    path += X.assembly(built, [("틀", frame_solid(0.0), up, 30.0), ("가까운 쪽 넓은 고리", ring_at(P1), up, 15.0), ("먼 쪽 넓은 고리", ring_at(P2), up, 15.0)])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    eye = tuple(np.array([0.0, YC, Z_F1]) + np.array([0.0, -(1.85 - 0.27), 3.55 - 0.24]) * 100.0)
    items = {
        "날의 그리는 가장자리": lambda th: [(*world((s, -0.5), th), Z_F1 + 0.05) for s in np.linspace(18, BL - 4, 14)],
        "두 다리": lambda th: [(*world((along(e, s)[0] - 7.5, along(e, s)[1]), th), Z_F1 + 0.05) for e in (E1, E2) for s in np.linspace(12, SE - 6, 8)],
        "두 핀": lambda th: [(p[0] + 5.0 * math.cos(a), p[1] + 5.0 * math.sin(a), Z_RING1 + 0.05) for p in (P1, P2) for a in np.linspace(0, 2 * math.pi, 8)],
        "모이는 금": lambda th: [(x, YC + (x - VP[0]) * math.tan(math.radians(b)), PT - GD + 0.05) for b, x0 in FAN for x in np.linspace(x0 + 1, FAN_X1 - 1, 14)],
    }
    got = X.seen(items, lambda th: [frame_solid(th), plate_solid(), *fixed_sticks().values(), ring_at(P1), ring_at(P2)], [float(v) for v in np.linspace(TH_LO, TH_HI, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_P[1] <= 40 and not RINGS
             and Z_P[1] >= Z_RING1 and Z_H[1] >= PT, f"{CUT_TXT}. 앞 끝 높이 핀 꼬치 {Z_P[1]:g}, 붙드는 꼬치 {Z_H[1]:g} mm, 넓은 고리 윗면 {Z_RING1:g} mm(뽑는 부품)")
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
MARK = "#1d4ed8"


def plate_fig(f, op=0.9):
    f.printed(plate_outline(), op)
    f.path(marks(), MARK, MARK, 0.4)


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
    f = K.Fig(1180, 800)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.at(665, 735, 3.75)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(plate_outline(), "#eef1f5", "#64748b", 1.2)
    f.path(marks(), MARK, MARK, 0.4)
    for beta, x0 in FAN:                                  # 뒤판 밖 먼 점까지 늘인 선(점선)
        ln = fan_line(beta, VP[0], x0)
        for s in np.arange(0.0, ln.length - 3.0, 6.0):
            a, b = ln.interpolate(s), ln.interpolate(s + 3.0)
            f.path(LineString([(a.x, a.y), (b.x, b.y)]).buffer(0.35), "#dc2626", "#dc2626", 0.3)
    f.path(Point(*VP).buffer(2.2, 32), "#dc2626", "#991b1b", 1.0)
    th = TRAVEL / 2                                      # 안쪽 금에 가장자리가 겹치는 자세
    f.path(at_pose(frame_outline(), TH_LO), "none", "#64748b", 1.0)
    frame_fig(f, th)
    pin_fig(f)
    for h in PIV:
        x, y = K.hole(h)
        f.text(x - 14.0, y - 1.5, h, "hn")
    for h in HOLDS:
        x, y = K.hole(h)
        f.text(x, y - 9.0, h, "hn")
    f.label(*VP, -150.0, 62.0, "먼 점(뒤판 밖)", "start", "s")        # 이름표 자리는 모두 mm
    f.label(*world((70.0, 0.0), th), 48.0, 134.0, "날의 그리는 가장자리", "start", "s")
    f.label(*world(KNOB, th), 32.0, 154.0, "손잡이(관절)", "start", "s")
    f.label(*world(along(E1, 40.0), th), -26.0, 60.0, "다리의 곧은 홈", "end", "s")
    f.label(*P2, -24.0, 152.0, "핀 기둥과 넓은 고리", "end", "s")
    f.label(-62.0, YC + (-62.0 - VP[0]) * math.tan(math.radians(TRAVEL / 2)), -70.0, 118.0, "받침판에 새긴 금", "middle", "s")
    f.text(10, 52, f"회색 선 = 가까운 쪽 끝까지 밀었을 때. 빨간 점선 = 금을 늘인 선. 먼 점은 뒤판 왼쪽 끝에서 약 {FAR_MM:.0f} mm 밖.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림(눕힌 뒤판)")


def draw_parts():
    f = K.Fig(1180, 1290)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm). 조립할 때는 뒤판을 눕혀요", "h", "start", px=True)

    f.at(590, 650, 3.4)
    f.text(590, 70, f"받침판(두께 {PT:g}, 금 깊이 {GD:g})", "t", "middle", px=True)
    plate_fig(f, 1.0)
    for x, y in (P1, P2, *HOLD_XY):
        f.path(Point(x, y).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 0.8)
    for q in (P1, P2):
        f.path(Point(*q).buffer(PIN_D / 2, 32).difference(Point(*q).buffer(K.FIT_D / 2, 32)), "#fbbf24", "#92400e", 1.0)
    f.dimension(P1[0] + 9, P1[1], P2[0] + 9, P2[1], f"핀 사이 {CH:g}, 기둥 지름 {PIN_D:g}", (78, -80))
    f.dimension(PLATE[0], PLATE[1] - 5, PLATE[2], PLATE[1] - 5, f"{PLATE[2] - PLATE[0]:g}", (0, 14))
    x0, y0, x1, y1 = frame_outline().bounds
    f.at(590 - 3.4 * (x0 + x1) / 2, 960 + 3.4 * (y0 + y1) / 2, 3.4)
    f.text(590, 700, f"틀(두께 {FT:g}, 손잡이 높이 {KNOB_TOP - Z_F0:g}, 다리 사이 {GAM:.0f}도, 다리와 날 사이 {LEG:.0f}도)", "t", "middle", px=True)
    f.printed(frame_plan(), 1.0)
    f.path(Point(*KNOB).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.dimension(0.0, y0 - 6, BL, y0 - 6, f"날 {BL:g}", (0, 14))
    f.dimension(BL + 6, -BW, BL + 6, 0.0, f"{BW:g}", (16, 0))
    K.notes(f, 1250, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.",
                      "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    pins = unary_union([Point(*p).buffer(CAP_D / 2, 24) for p in (P1, P2)])
    posts = unary_union([Point(*p).buffer(PIN_D / 2, 24) for p in (P1, P2)])
    base = plate_outline().difference(marks())
    frame = unary_union([at_pose(frame_plan(), 0.0), Point(*world(KNOB, 0.0)).buffer(KNOB_R, 32)])
    sk = [*PIV, *HOLDS]
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[base, posts], sk=sk, text=[(40, 24, "K4·K12 만 25 mm")]),
        dict(cap=Tx[2], old=[base, posts], sk_old=sk, new=[frame], text=[(55, 130, "두 홈을 두 핀에")]),
        dict(cap=Tx[3], old=[base, frame], sk_old=sk, new=[pins], text=[(55, 130, "넓은 고리 둘")]),
        dict(cap=Tx[4], old=[base, frame], sk_old=sk, arrows=[(55, 100, 55, 135), (55, 72, 55, 37)], text=[(80, 140, "먼 쪽·가까운 쪽")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"408-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    return dict(turn=0, view=dict(az=-12, el=28, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("plate", plate_solid()), *[sk(SK_P, h, fs[f"꼬치 {h}"]) for h in PIV], *[sk(SK_H, h, fs[f"꼬치 {h}"]) for h in HOLDS]]),
        dict(text=Tx[2], add=[pr("frame", frame_solid(0.0))]),
        dict(text=Tx[3], add=[pr("cap", ring_at(P1)), pr("cap", ring_at(P2))]),
        dict(text=Tx[4], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
