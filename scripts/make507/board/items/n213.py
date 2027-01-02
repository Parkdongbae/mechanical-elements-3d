# 213 다른 종류의 멈추개 — 출력만으로 만들기(구멍판, 세운 뒤판 정면)
# 뒤의 감기 바퀴 A 의 핀이 한 바퀴에 한 번 앞 원판 B 의 곧은 홈에 들어가 B 를 한 칸(18도) 돌린다. 홈 여섯을 다 지나면 홈 없는 높은 테가 핀을 막는다.
# 원본: src/mm507/models/m213.ts, kit/k213.ts, 설계표 docs/mm507-sheets/213.md(「사용자 지적 수정」의 치수). 두 축 사이 0.95 를 60 mm 로(1 단위 = 63.16 mm).
# 설계표와 다른 데: 높은 테가 시작하는 각을 333·207도에서 327·213도로(333 에서는 핀이 계단 모서리를 비스듬히 밀어 B 가 밀려 돌아감), 손잡이는 핀 쪽,
#   B 는 꼬치 넷으로 잡은 굵은 통 둘레를 돌고 뒷면 빈칸으로 무게를 맞춤.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계 +. al: A 각(핀 방향, 0 = 오른쪽), be: B 각.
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
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import stage as ST  # noqa: E402

NO = 213
NAME = "다른 종류의 멈추개"
MODEL = "m213"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_A, H_B = "K4", "K10"                                   # 감기 바퀴 A, 홈 원판 B 의 가운데
H_HUB = ["J9", "L9", "J11", "L11"]                       # B 가 도는 통을 잡는 꼬치 넷
A, B = K.hole(H_A), K.hole(H_B)                          # (0, 50), (0, 110)
D = 60.0                                                 # 설계표 0.95
U = D / 0.95
RF = D * math.sin(9.0 * DEG)                             # 핀이 도는 반지름 9.39
RL, RH = 0.877 * U, 0.947 * U                            # 낮은 테(홈이 있는 곳) 55.4, 높은 테 59.8
HIGH0, HIGH1 = 327.0, 213.0                              # 높은 테: 327도에서 반시계로 213도까지(설계표 333, 207)
PR = 4.2                                                 # 핀 반지름
HW = PR + 0.6                                            # 홈 반폭
BOT = D - RF - PR - 1.0                                  # 홈 바닥 45.4
CH_W, CH_D = 1.2, 1.6                                    # 홈 입구 모따기(한쪽 넓어짐, 깊이)
SLOTS = [225.0 + 18.0 * i for i in range(6)]
BETA0, HALF = 54.0, 81.0
FLAT = 3.2                                               # 핀 끝의 납작한 면(가운데에서)
SOCK = 0.12                                              # 팔 구멍 틈

# ═════════════════ 앞뒤 ═════════════════
ZW0, ZW1 = 0.2, 3.3                                      # 감기 바퀴
ZB0, ZB1 = 3.8, 9.8                                      # 홈 원판
ZH = 10.3                                                # 통 앞 끝 = 턱 뒤
ZF1 = 13.3                                               # 통 턱 앞
ZR0, RING_T = 13.5, 4.0                                  # 통 꼬치 앞 고리
ZM0, ZM1 = 10.3, 15.0                                    # 손잡이 원판
ZD = 10.2                                                # 핀의 둥근 몸이 끝나는 곳(위는 납작한 면)
ZKN = 21.0                                               # 손잡이 앞 끝
ZAR = ZM1 + 0.5                                          # 바퀴 축 고리
SK_B, SK_A = 25, 30
HUB_R, FL_R = 19.0, 21.0
B_BORE = HUB_R + 0.3
RW = 38.0                                                # 감기 바퀴 반지름
ARM_BORE = 3.0                                           # 팔의 축 구멍 반지름(꼬치가 힘을 받지 않게 헐겁게)
KN_D, KN_R = 18.5, 4.5                                   # 손잡이 가운데까지, 손잡이 반지름
DISC_R = KN_D + KN_R + 1.5                               # 손잡이 원판(축이 가운데라 돌아도 윤곽이 그대로: 튀어나온 모서리가 없음)
POCKET_IN, POCKET_OUT, POCKET_T = 23.0, 50.0, 4.8        # 무게 맞춤 빈칸(B 뒷면)


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot(p, a):
    co, si = math.cos(a * DEG), math.sin(a * DEG)
    return (p[0] * co - p[1] * si, p[0] * si + p[1] * co)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def turned(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def sector(a0, a1, r):
    return Polygon([(0.0, 0.0)] + [pol(r, float(a)) for a in np.linspace(a0, a1, max(8, int((a1 - a0) / 1.0)))])


# ═════════════════ 홈 원판 B ═════════════════
def slot_shape(a):
    s = Polygon([(BOT, -HW), (RL - CH_D, -HW), (RL, -HW - CH_W), (RL + 6, -HW - CH_W), (RL + 6, HW + CH_W), (RL, HW + CH_W), (RL - CH_D, HW), (BOT, HW)])
    return turned(s, a)


@lru_cache(None)
def b_outline():
    """B 바깥 모양(축이 원점, 통 구멍은 안 뺌)"""
    g = unary_union([circ(RL, n=720), circ(RH, n=720).intersection(sector(HIGH0, HIGH1 + 360.0, RH + 10))])
    return g.difference(unary_union([slot_shape(a) for a in SLOTS]))


def b_plan():
    return b_outline().difference(circ(B_BORE, n=256))


def pocket(half):
    ring = circ(POCKET_OUT).difference(circ(POCKET_IN))
    return ring.intersection(sector(90.0 - half, 90.0 + half, RH + 10))


@lru_cache(None)
def balance():
    """뒷면 빈칸의 반각: 빈칸까지 넣은 무게중심이 축에 오게. (반각, 남은 치우침 mm)"""
    p = b_plan()

    def com(h):
        q = pocket(h)
        a, c = p.area * (ZB1 - ZB0), p.centroid
        v, d = q.area * POCKET_T, q.centroid
        return (a * c.y - v * d.y) / (a - v)
    lo, hi = 20.0, 120.0
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if com(m) > 0 else (lo, m)
    return lo, abs(com(lo))


def marks_b():
    """B 앞면에 사인펜으로 칠하는 곳(새기면 바닥에 닿는 면이 뜨므로 파지 않음): 높은 테가 시작하는 두 곳, 가운데 둥근 금, 원본의 좁은 홈 줄"""
    m = [turned(box(47.0, 1.2, 57.0, 4.2), HIGH0), turned(box(47.0, -4.2, 57.0, -1.2), HIGH1)]
    m.append(circ(28.0).difference(circ(26.8)))
    m.append(turned(box(28.0, -2.0, 52.0, 2.0), 90.0))
    return unary_union(m)


# ═════════════════ A: 바퀴, 핀, 손잡이 원판 ═════════════════
def d_shape(r, flat):
    return circ(r, (RF, 0.0), 96).intersection(box(RF - r - 1, -r - 1, RF + flat, r + 1))


def teeth_marks():
    """바퀴 앞면에 새긴 비스듬한 톱니 24개"""
    out = []
    for k in range(24):
        a = 15.0 * k
        out.append(Polygon([pol(RW - 6.0, a), pol(RW - 2.2, a), pol(RW - 6.0, a + 11.0)]))
    return unary_union(out)


def wheel_plan():
    return circ(RW, n=192).difference(circ(K.TURN_D / 2, n=64))


def arm_plan():
    return circ(DISC_R, n=192).difference(circ(ARM_BORE, n=64)).difference(d_shape(PR + SOCK, FLAT + SOCK))


def knob_plan():
    return circ(KN_R, (KN_D, 0.0), 96)


@lru_cache(None)
def wheel_local():
    m = K.prism(wheel_plan(), ZW0, ZW1) - K.prism(teeth_marks(), ZW1 - 0.8, ZW1 + 1.0)
    m += cyl(PR, ZW1 - 0.01, ZD, (RF, 0.0), 96)
    m += K.prism(d_shape(PR, FLAT), ZD - 0.01, ZM1)
    return m


@lru_cache(None)
def arm_local():
    return K.prism(arm_plan(), ZM0, ZM1) + K.prism(knob_plan(), ZM1 - 0.01, ZKN)


@lru_cache(None)
def b_local():
    return K.prism(b_plan(), ZB0, ZB1) - K.prism(pocket(balance()[0]), ZB0 - 1.0, ZB0 + POCKET_T)


def hub_holes():
    return [(K.hole(h)[0] - B[0], K.hole(h)[1] - B[1]) for h in H_HUB]


@lru_cache(None)
def hub_local():
    m = cyl(HUB_R, 0.0, ZH + 0.01, n=192) + cyl(FL_R, ZH, ZF1, n=192)
    for c in hub_holes():
        m -= cyl(K.FIT_D / 2, -1.0, ZF1 + 1.0, c, 64)
    return m


def ring(c, z, t):
    return ST.ring(t).translate((c[0], c[1], z))


def a_at(al):
    return {"감기 바퀴": wheel_local().rotate((0.0, 0.0, al)).translate((A[0], A[1], 0.0)),
            "손잡이 원판": arm_local().rotate((0.0, 0.0, al)).translate((A[0], A[1], 0.0))}


def b_at(be):
    return b_local().rotate((0.0, 0.0, be)).translate((B[0], B[1], 0.0))


# ═════════════════ 움직임 ═════════════════
def beta_of(al):
    """A 각 → B 각(kit/k213.ts betaOf213 과 같은 식)"""
    k = math.floor((al - 90.0) / 360.0 + 0.5)
    if k < 0:
        return BETA0
    if k > 5:
        return BETA0 - 108.0
    ac, base = 90.0 + 360.0 * k, BETA0 - 18.0 * k
    if al < ac - HALF:
        return base
    if al > ac + HALF:
        return base - 18.0
    return base + math.degrees(math.atan2(-D + RF * math.sin(al * DEG), RF * math.cos(al * DEG))) + 81.0


def pin_at(al):
    return (A[0] + RF * math.cos(al * DEG), A[1] + RF * math.sin(al * DEG))


def pin_in_b(al, be):
    """B 좌표에서 핀 가운데"""
    p = pin_at(al)
    return rot((p[0] - B[0], p[1] - B[1]), -be)


def b_shape(e):
    g = b_outline()
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def b_prep(e):
    g = b_shape(e)
    shapely.prepare(g)
    return g


def pin_gap(al, be, e=0.0):
    """핀 겉과 B 사이 틈(겹치면 음수). e: 윤곽이 한쪽으로 통통한 양"""
    q = Point(pin_in_b(al, be))
    g = b_prep(e)
    return (-g.exterior.distance(q) if g.contains(q) else g.distance(q)) - (PR + e)


@lru_cache(None)
def stops(e=0.0):
    """손잡이를 두 쪽으로 돌려 핀이 처음 닿는 A 각(풀기 끝, 감기 끝)"""
    out = []
    for al0, sgn in ((90.0 - 160.0, -1.0), (90.0 + 5 * 360.0 + 160.0, 1.0)):
        a = al0
        while pin_gap(a, beta_of(a), e) > 0:
            a += sgn * 0.5
            if abs(a - al0) > 360:
                raise RuntimeError("멈춤이 없음")
        lo, hi = a - sgn * 0.5, a
        for _ in range(20):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if pin_gap(m, beta_of(m), e) <= 0 else (m, hi)
        out.append(lo)
    return tuple(out)


def contact(al, be, e=0.0):
    """멈춤에서 닿는 점: (B 가운데에서 닿는 점까지 힘의 선의 팔 mm, A 가운데에서 힘의 선까지 팔 mm, 닿는 점의 B 로컬 각, B 가운데에서 거리)"""
    p = np.array(pin_in_b(al, be))
    q = np.array(nearest_points(b_shape(e).exterior, Point(p))[0].coords[0])
    n = (p - q) / np.linalg.norm(p - q)
    arm_b = abs(float(q[0] * n[1] - q[1] * n[0]))
    nw = np.array(rot(n, be))
    r = np.array(pin_at(al)) - np.array(A)
    arm_a = abs(float(r[0] * nw[1] - r[1] * nw[0]))
    return arm_b, arm_a, math.degrees(math.atan2(q[1], q[0])) % 360.0, float(np.linalg.norm(q))


def free_arc(al, e=0.0, near=None):
    """핀을 al 에 둔 채 B 를 손으로 돌릴 수 있는 범위(be0, be1). near 에 가까운(그 값을 품은) 한 토막"""
    near = beta_of(al) if near is None else near
    for db in (0.0, 0.3, -0.3, 0.8, -0.8, 1.5, -1.5):
        if pin_gap(al, near + db, e) > 0:
            near += db
            break
    else:
        return near, near
    out = []
    for s in (-1.0, 1.0):
        d, step = 0.0, 0.4
        while d < 360.0 and pin_gap(al, near + s * (d + step), e) > 0:
            d += step
        if d < 360.0:
            lo, hi = d, d + step
            for _ in range(8):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if pin_gap(al, near + s * m, e) > 0 else (lo, m)
            d = lo
        out.append(near + s * d)
    if out[1] - out[0] >= 360.0:
        return near - 180.0, near + 180.0
    return out[0], out[1]


# ═════════════════ 서 있는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "통": hub_local().translate((B[0], B[1], 0.0)),
         "바퀴 축 꼬치": sk(A, -K.BOARD_T, -K.BOARD_T + SK_A), "바퀴 축 고리": ring(A, ZAR, RING_T)}
    for h in H_HUB:
        d[f"통 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_B)
        d[f"통 고리 {h}"] = ring(K.hole(h), ZR0, RING_T)
    return d


def movers(al, be=None):
    m = a_at(al)
    m["홈 원판"] = b_at(beta_of(al) if be is None else be)
    return m


ASM = -90.0                                              # 조립 자세: 핀과 손잡이가 아래(풀기 끝 가까이)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: (g.buffer(e, 8) if e else g).simplify(0.02)                 # noqa: E731
    ci = lambda r, c=(0.0, 0.0): circ(r, c, 96)                                 # noqa: E731
    disc = unary_union([ci(RL), ci(RH).intersection(sector(HIGH0, HIGH1 + 360.0, RH + 10))]).difference(unary_union([slot_shape(a) for a in SLOTS] + [ci(B_BORE)]))
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "감기 바퀴": ("A", fat(ci(RW)), ZW1),
            "손잡이 원판과 핀": ("A", fat(ci(DISC_R)), ZM1),                      # 구멍은 핀과 꼬치, 고리가 채움
            "손잡이": ("A", fat(ci(KN_R, (KN_D, 0.0))), ZKN),
            "홈 원판": ("B", fat(disc), ZB1),
            "통 턱과 고리 넷": ("fix", fat(ci(FL_R, B)), ZR0 + RING_T),          # 고리 넷은 턱 둘레 안이라 한 몸(높이는 고리 앞)
            "바퀴 축 꼬치": ("fix", fat(ci(K.SKEWER_D / 2, A)), -K.BOARD_T + SK_A)}   # 홈 원판 층에 드러나는 꼬치 몸


S_LIST = (-180.0, -135.0, -90.0, -45.0, 0.0, 30.0, 60.0, 90.0, 180.0 - 30.0)


def pinch_paths():
    def wind(t, e):
        return {"A": (t, A), "B": (beta_of(t), B)}

    def b_hand(t, e, s):
        lo, hi = arc_cached(round(float(s), 3), e)
        return {"A": (float(s), A), "B": (lo + t * (hi - lo), B)}
    return [X.Path("손잡이로 감고 풀기", wind, lambda e: stops(e)[0], lambda e: stops(e)[1], "swing", hand=[("A", (KN_D, 0.0))], mates=()),
            X.Path("B 를 직접 손으로 돌리기", b_hand, 0.0, 1.0, "swing", hand=[("B", (RH, 0.0))], hold=(-180.0, 150.0, 5, "핀 각"),
                   same="핀에서 먼 자리에서는 B 가 온 바퀴 돌아 윤곽 오차와 상관이 없음")]


@lru_cache(20000)
def arc_cached(s, e):
    return free_arc(s, e)


def finger_solids(path, t, e):
    if path.startswith("손잡이"):
        m = movers(t)
    else:
        s = float(path.split("핀 각 ")[1].rstrip(")"))
        lo, hi = arc_cached(round(s, 3), e)
        m = movers(s, lo + t * (hi - lo))
    return [*statics().values(), *m.values()]


WHY_FREE = "꼬치와 통 둘레 틈 0.2~0.3 mm 는 윤곽 오차 0.3 안"


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), no_play={g: WHY_FREE for g in "AB"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 힘 ═════════════════
def stop_force():
    """멈춤에서 손잡이(가운데 반지름 KN_D)를 50 뉴턴으로 돌릴 때 핀과 테 사이 힘(두 끝, 뽑기 오차 가운데 가장 큰 것)"""
    worst = 0.0
    for e in (0.0, 0.3, -0.3):
        for al in stops(e):
            worst = max(worst, X.HOLD * KN_D / contact(al, beta_of(al), e)[1])
    return worst


Z_BM = (ZB0 + ZB1) / 2                                   # 핀이 B 를 미는 높이
Z_WM = (ZW0 + ZW1) / 2                                   # 바퀴가 꼬치에 닿는 높이


def couple_pull():
    """감기 바퀴를 앞으로 젖히는 돌림힘(핀의 힘과 손의 힘이 서로 반대)을 뒤판 면이 받고, 남는 몫을 앞 고리가 당겨 받음"""
    F, H = stop_force(), X.HOLD
    resid = H * ZKN - F * Z_BM + (F - H) * Z_WM
    return max(resid, 0.0) / RW


def stress_rows():
    H, F = X.HOLD, stop_force()
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    zp = math.pi * (2 * PR) ** 3 / 32
    d_eq = PR + FLAT
    tq = H * (KN_D - RF)                                                     # 팔이 핀에 거는 비틂
    tau = 16 * tq / (math.pi * d_eq ** 3)
    sig_top = H * (ZM0 - ZD + 1.0) / (math.pi * d_eq ** 3 / 32)
    return [
        (f"핀(세워 뽑음, 층 사이. 테가 미는 힘 {F:.0f} 뉴턴)", max(F * (Z_BM - ZW1), H * (ZM0 + 2.0 - Z_BM)) / zp, X.LIM_X),
        ("핀 끝 납작한 곳의 비틂과 굽힘(층 사이)", sig_top / 2 + math.hypot(sig_top / 2, tau), X.LIM_X),
        ("바퀴 축 꼬치(바퀴 두께 가운데에서 자름)", (F - H) * Z_WM / zsk, X.LIM_SK),
        ("바퀴 축 꼬치(손의 힘을 반대로 쳐서 핀의 힘과 더해진다고 침)", (F + H) * Z_WM / zsk, X.LIM_SK),
        ("원판 통 꼬치 넷(핀의 힘을 나눠 받음)", F / 4 * Z_BM / zsk, X.LIM_SK),
        ("손잡이 원판(핀 구멍과 손잡이 사이 굽힘)", H * (KN_D - RF) / (ZM1 - ZM0) / (13.2 ** 2) * 6, X.LIM_P),
        ("손잡이 기둥 뿌리(층 사이)", H * (ZKN - ZM1) / (math.pi * (2 * KN_R) ** 3 / 32), X.LIM_X),
        ("홈 원판의 높은 테(핀이 누르는 곳, 눌림)", F / (2 * PR * (ZB1 - ZB0 - 0.6)), X.LIM_P),
    ]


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
    dict(file="213-wheel.stl", label="감기 바퀴(핀과 한 몸)", count=1, make=lambda: flat_make(wheel_local()), pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 100퍼센트"),
    dict(file="213-disc.stl", label="홈 원판", count=1, make=lambda: flat_make(flip(b_local())), pose="매끈한 앞면을 바닥에 놓고 뒷면의 빈칸이 위를 보게 뽑아요. 채움 100퍼센트(무게가 고루 나가야 해요), 밝은 색"),
    dict(file="213-hub.stl", label="원판 통(원판이 도는 통)", count=1, make=lambda: flat_make(flip(hub_local())), pose="넓은 턱을 바닥에 놓고 뽑아요. 벽 6겹, 채움 50퍼센트"),
    dict(file="213-arm.stl", label="손잡이 원판", count=1, make=lambda: flat_make(arm_local()), pose="납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트, 눈에 띄는 색"),
]
SKEWERS = [
    dict(len=SK_A, count=1, use="감기 바퀴 축", at=[H_A]),
    dict(len=SK_B, count=4, use="원판 통을 뒤판에", at=list(H_HUB)),
]
RINGS = {4: 5}
BUY = []


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="뒤의 감기 바퀴에 핀이 하나 서 있어요. 바퀴를 한 바퀴 돌릴 때마다 핀이 앞 원판의 홈 하나에 들어가 원판을 한 칸 밀고 나와요. "
              "원판에는 홈이 여섯 개뿐이에요. 홈을 다 지나면 홈이 없는 높은 테가 핀 앞을 가로막아 더는 감을 수 없어요. "
              "태엽을 너무 많이 감거나 다 풀지 않게 하는 장치예요.",
    steps=[
        f"꼬치를 {SK_A} mm 로 한 개, {SK_B} mm 로 네 개 잘라 끝을 사포로 다듬고, 4 mm 멈춤 고리 5개를 뽑아 둬요.",
        f"{SK_A} mm 꼬치 1개를 {H_A} 구멍에 끝까지 꽂고 감기 바퀴를 끼워요. 핀이 앞을 보고 아래로 가게 돌려 놓아요.",
        "홈 원판의 높은 테가 시작하는 두 곳을 빨간 사인펜으로 칠하고, 매끈한 면이 앞으로 오게 바퀴 앞에 대요. 첫 홈이 핀 가까이 아래에 오고 나머지 홈은 오른쪽으로 올라가게 해요. 가운데 큰 구멍에 앞에서 원판 통을 넣어요(넓은 턱이 앞).",
        f"{SK_B} mm 꼬치 4개를 통의 구멍에 지나 {', '.join(H_HUB)} 구멍에 끝까지 꽂고 고리 4개를 눌러 끼워요.",
        "둥근 손잡이 원판의 납작한 구멍을 핀 끝에 맞춰 끝까지 눌러 끼워요. 구멍에 핀 끝이 보여요. 바퀴 축 꼬치 끝에 남은 고리 1개를 끼워요.",
        "손잡이를 시계 반대쪽으로 돌려 감아요. 한 바퀴에 원판이 한 칸 가요. 멈추면 거꾸로 돌려 풀어 봐요. 원판은 손으로 돌리지 말아요.",
    ],
    ask=["감기 바퀴를 몇 바퀴 돌리면 멈출까요? 홈의 수와 견줘 봐요.",
         "핀이 홈에서 나온 동안 원판은 왜 가만히 있을까요?",
         "홈을 하나 더 파면 어떻게 달라질까요?"],
    simplify=[
        "핀이 계단 모서리를 비스듬히 밀어 원판이 밀려 돌아가지 않도록, 높은 테가 시작하는 곳을 원본보다 6도 앞으로 옮겼어요. 핀이 테의 둥근 면에 똑바로 부딪혀 멈춰요.",
        "원본의 가는 축 대신 꼬치 네 개로 잡은 굵은 통 둘레를 원판이 돌아요. 원판 뒷면에는 빈칸을 파서 어느 쪽으로도 저절로 돌지 않게 무게를 맞췄어요.",
        "원본의 손잡이 막대 대신 둥근 손잡이 원판을 핀 끝에 씌우고, 손잡이는 핀 쪽에 세웠어요. 튀어나온 막대가 없어 손가락이 끼지 않아요. 그 대신 앞에서 보면 핀이 홈에 드는 자리는 원판에 가려요. 옆에서 비스듬히 보거나 원판 구멍의 핀 끝을 봐요.",
        "감기 바퀴의 톱니는 앞면에 새긴 무늬로만 만들었어요. 바퀴 수를 알려 주는 불빛은 만들지 않았어요.",
        "원본의 좁은 홈 한 줄은 쓰임을 알 수 없어 사인펜으로 그리는 줄로만 남겼어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 핀이 홈에 걸리면 홈 안쪽을 사포로 살짝 다듬어요. 원판이 저절로 돌면 통 앞 턱과 원판 사이에 먼지가 없는지 보고 다시 끼워요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def pin_tip(s):
        c = pin_at(s)
        return [np.array((c[0] + dx, c[1] + dy, ZM1 + 0.05)) for dx, dy in ((0, 0), (1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5))]

    def grooves(s):
        be = beta_of(s)
        return [np.array((*pol(RL - 3.0, a + be + sg * (HW + 2.0) / (RL * DEG), B), ZB1 + 0.05)) for a in SLOTS for sg in (-1, 1)]

    def steps_(s):
        be = beta_of(s)
        return [np.array((*pol(r, a + be, B), ZB1 + 0.05)) for a in (HIGH0 + 2.0, HIGH1 - 2.0) for r in (RH - 1.0, RH - 2.5)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.3, 1.70, 6.2), (0.1, 1.65, 0.1), (B[0] + 5.0, 101.0, ZB1), U)
    al0, al1 = stops()
    return X.seen({"핀 끝": pin_tip, "홈 여섯": grooves, "높은 테 계단": steps_}, solids, [float(v) for v in np.linspace(al0, al1, 49)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_A, H_B, *H_HUB]
    al0, al1 = stops()
    turns = (al1 - al0) / 360.0
    rows.add("자리: 꼬치가 뒤판 구멍에, 두 축 사이 60 mm, 바퀴와 원판이 바닥판 위와 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and abs(B[1] - A[1] - D) < 1e-9
             and A[1] - RW >= K.BASE_TOP + 2 and B[1] + RH <= K.BOARD_Y[1] - 2,
             f"바퀴 가운데 {H_A}, 원판 가운데 {H_B}(통 꼬치 {', '.join(H_HUB)}). 바퀴 아래 끝 {A[1] - RW:.1f}, 원판 위 끝 {B[1] + RH:.1f} mm")
    # 요점
    per = [beta_of(90 + 360 * k + 180) - beta_of(90 + 360 * k - 180) for k in range(6)]
    moving = [a for a in np.arange(-90.0, 270.0, 0.5) if abs(beta_of(a + 0.5) - beta_of(a)) > 1e-9]
    rows.add("요점 1: 한 바퀴에 홈 하나, 원판이 18도씩 여섯 번", all(abs(p + 18) < 1e-6 for p in per), f"한 바퀴마다 {', '.join(f'{-p:.1f}' for p in per)}도. 한 바퀴 360도 가운데 미는 동안 {len(moving) * 0.5:.0f}도")
    rows.add("요점 2: 홈을 다 지나면 높은 테가 핀을 막음(감기와 풀기 두 끝)", 5.9 <= turns <= 7.0,
             f"풀기 끝 {al0:.1f}도, 감기 끝 {al1:.1f}도, 끝에서 끝까지 {turns:.2f}바퀴(원본 모델 6.42)")
    cs = {(k, e): contact(stops(e)[k], beta_of(stops(e)[k]), e) for k in (0, 1) for e in (0.0, 0.3, -0.3)}
    rim = all(HIGH0 + 2.0 <= v[2] if k == 1 else v[2] <= HIGH1 - 2.0 for (k, e), v in cs.items())
    F = stop_force()
    hold = F * 0.3 * K.SKEWER_D / 5.2 * B_BORE * 0.2                              # 통 마찰의 작은 몫
    rows.add("멈춤: 핀이 높은 테의 둥근 면에 똑바로 닿아 원판을 돌리지 않음(윤곽 그대로와 0.3 mm 크고 작을 때)", rim and max(v[0] for v in cs.values()) <= 1.0,
             f"힘의 선이 원판 가운데를 비껴가는 거리 최대 {max(v[0] for v in cs.values()):.2f} mm(원판을 돌리는 힘 {F * max(v[0] for v in cs.values()):.0f} 뉴턴밀리미터, 통에서 마찰 0.2 로 버티는 힘 {0.2 * F * B_BORE:.0f}). "
             + ", ".join(f"{'감기' if k else '풀기'} {e:+.1f}: 원판 각 {v[2]:.1f}도" for (k, e), v in cs.items()) + f". 높은 테는 {HIGH0:.0f}도부터 {HIGH1:.0f}도까지")
    # 거꾸로 여섯 칸
    seq = [round(beta_of(a), 3) for a in np.linspace(al1, al0, 4001)]
    back_ok = seq[0] == BETA0 - 108 and seq[-1] == BETA0 and all(b >= a - 1e-9 for a, b in zip(seq, seq[1:]))
    gmin, gat = 9e9, 0.0
    for a in np.arange(al0 + 2.0, al1 - 2.0, 0.5):
        g = pin_gap(float(a), beta_of(float(a)))
        if g < gmin:
            gmin, gat = g, a
    rows.add("거꾸로 돌리면 여섯 칸을 되돌아가 반대쪽 끝에서 멈춤, 가는 동안 핀과 원판이 안 겹침(0.5도 간격)", back_ok and gmin > 0.15,
             f"원판 각 {seq[0]:.0f}도에서 {seq[-1]:.0f}도로. 끝 2도를 뺀 가장 가까운 틈 {gmin:.2f} mm(A {gat:.0f}도)")
    # 핀 입구: 원판이 틀어져 있어도
    half = {}
    for e in (0.0, 0.3, -0.3):
        worst = 9e9
        for k in range(6):
            ac = 90.0 + 360.0 * k
            for sg, al_in, base in ((1, ac - HALF, BETA0 - 18 * k), (-1, ac + HALF, BETA0 - 18 * k - 18)):
                for db in (-1.5, 1.5):
                    # 원판이 db 틀어진 채 핀이 들어오면 홈 벽이나 모따기가 원판을 끌어 바로잡을 수 있어야 함: 닿는 곳이 입구 모따기 안쪽
                    lo = 0.0
                    for a in np.arange(al_in - sg * 30.0, al_in + sg * 60.0, sg * 0.5):
                        if pin_gap(float(a), base + db, e) <= 0:
                            q = nearest_points(b_shape(e).exterior, Point(pin_in_b(float(a), base + db)))[0]
                            qa = math.degrees(math.atan2(q.y, q.x)) % 360
                            near = min(SLOTS, key=lambda s: abs(s - qa))
                            lo = abs(q.x * math.sin(near * DEG) - q.y * math.cos(near * DEG))      # 닿는 점이 홈 가운데 선에서 떨어진 거리
                            break
                    worst = min(worst, HW + CH_W - e + 0.3 - lo)
        half[e] = worst
    entry = all(v > 0 for v in half.values())
    rows.add("핀이 홈 입구에 맞서 서지 않음: 원판이 1.5도 틀어진 채로도 핀이 입구 빗면 안에 닿음", entry,
             f"입구 반폭 {HW + CH_W:.1f} mm(홈 반폭 {HW:.1f}, 핀 반지름 {PR:.1f}). 닿는 점이 입구 끝에서 안쪽으로 남는 거리: " + ", ".join(f"윤곽 {e:+.1f}: {v:.2f} mm" for e, v in half.items()))
    play = math.degrees((HW - PR) / (D - RF))
    hang, e_left = balance()
    fric_e = 0.2 * B_BORE
    rows.add("원판이 저절로 돌지 않음: 빈칸까지 넣은 무게 치우침이 통 마찰(0.2)이 버티는 거리의 3분의 1 아래", e_left <= fric_e / 3 and b_plan().centroid.distance(Point(0, 0)) > fric_e / 3,
             f"빈칸(반각 {hang:.1f}도, 깊이 {POCKET_T} mm) 넣고 치우침 {e_left:.2f} mm, 빈칸이 없으면 {b_plan().centroid.distance(Point(0, 0)):.1f} mm. 마찰이 버티는 거리 {fric_e:.1f} mm(통 반지름 {HUB_R:.0f}). "
             f"핀이 홈 안에 있을 때 원판 헐거움 {play:.1f}도. 속이 꽉 찬 출력(채움 100퍼센트)일 때의 값")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 3))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, 바퀴, 핀, 손잡이 원판과 손잡이, 홈 원판, 통 턱과 통 고리, 바퀴 축 꼬치(손잡이로 감고 풀기, 핀을 여러 자리에 두고 원판을 직접 돌리기. 뺀 짝 없음. 바퀴 축 고리는 손잡이 원판 앞에 있고 원판 윤곽 안이라 몸에 넣지 않음)")
    rows.stress(stress_rows(), note=f"멈춘 채 손잡이를 50 뉴턴으로 더 돌릴 때: 핀과 테 사이 {F:.0f} 뉴턴")
    cp = couple_pull()
    rows.add(f"멈춘 채 50 뉴턴으로 돌려도 바퀴 앞 고리가 안 밀려남: 고리를 당기는 힘 {X.PEG_LIM:.1f} 뉴턴 아래(손의 힘은 손잡이 앞 끝)", cp <= X.PEG_LIM,
             f"젖히는 몫을 바퀴 가장자리(반지름 {RW:.0f})와 고리가 받음: {cp:.1f} 뉴턴")
    poses = [float(v) for v in np.linspace(al0, al1, 145)] + [al0, al1]
    v, who, n = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(두 끝 사이 전부)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    d_ov = (m["감기 바퀴"] ^ m["손잡이 원판"]).volume()
    rows.add("팔 구멍에 핀 끝이 들어감(겹침 0, 납작한 면으로 돌지 않게)", d_ov <= X.TOL_V and (PR - FLAT) >= 0.8, f"겹침 {d_ov:.4f} 세제곱 mm, 구멍 틈 {SOCK} mm, 물리는 깊이 {ZM1 - ZM0:.0f} mm, 납작한 깊이 {PR - FLAT:.1f} mm")
    z = (0, 0, 1)
    order = [("바퀴 축 꼬치", S0["바퀴 축 꼬치"], z, 30.0), ("감기 바퀴", m["감기 바퀴"], z, 30.0), ("홈 원판", m["홈 원판"], z, 20.0), ("원판 통", S0["통"], z, 25.0)]
    for h in H_HUB:
        order += [(f"통 꼬치 {h}", S0[f"통 꼬치 {h}"], z, 30.0), (f"통 고리 {h}", S0[f"통 고리 {h}"], z, 20.0)]
    order += [("손잡이 원판", m["손잡이 원판"], z, 20.0), ("바퀴 축 고리", S0["바퀴 축 고리"], z, 15.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"원판 앞": X.first_stop(m["홈 원판"], [S0["통"]], z), "통 앞": X.first_stop(S0["통"], [S0[f"통 고리 {h}"] for h in H_HUB], z),
          "팔 앞": X.first_stop(m["손잡이 원판"], [S0["바퀴 축 고리"]], z), "바퀴 앞": X.first_stop(m["감기 바퀴"], [m["홈 원판"], S0["바퀴 축 고리"]], z)}
    rows.add("안 빠짐: 통 턱이 원판을, 고리가 통과 팔을, 원판이 바퀴를 막음", all(t < 2.0 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치와 고리는 마찰로 버팀")
    walls = {"원판(구멍과 홈)": K.min_wall(b_plan()), "통": HUB_R - max(math.hypot(*c) for c in hub_holes()) - K.FIT_D / 2, "팔 구멍 둘레": min(arm_plan().exterior.distance(d_shape(PR + SOCK, FLAT + SOCK)), d_shape(PR + SOCK, FLAT + SOCK).distance(circ(ARM_BORE))),
             "빈칸 앞 살": ZB1 - ZB0 - POCKET_T, "빈칸 안쪽 살": POCKET_IN - B_BORE, "바퀴 구멍과 핀 사이": RF - PR - K.TURN_D / 2}
    rows.add("살 두께: 축 구멍과 핀 둘레, 빈칸 둘레 1.0 mm(앞 살), 나머지 1.5 mm 이상", all(v >= (1.0 if k == "빈칸 앞 살" else 1.5) for k, v in walls.items()), ", ".join(f"{k} {v:.1f} mm" for k, v in walls.items()))
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "손잡이 원판이나 통 턱을 앞으로 50 뉴턴으로 잡아당기면 꼬치를 뽑는 힘 한도 13.6 뉴턴을 넘어, 마찰로만 버티는 꼬치와 고리가 빠질 수 있음(부러지거나 끼는 일은 아님). 원판을 손으로 돌려 칸을 옮기면 멈추는 바퀴 수가 달라짐")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    rows.add("꼬치 길이 5 mm 단위, 고리 속까지 닿음", -K.BOARD_T + SK_A >= ZAR + RING_T - 1.0 and -K.BOARD_T + SK_B >= ZR0 + RING_T - 1.0,
             f"{SK_A} mm 1개(끝 {-K.BOARD_T + SK_A}, 고리 {ZAR:.1f} 에서 {ZAR + RING_T:.1f}), {SK_B} mm 4개(끝 {-K.BOARD_T + SK_B}, 고리 {ZR0} 에서 {ZR0 + RING_T})")
    used = sum(int(y_) for t_ in T[1:] for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == 5 and 5 <= len(T) <= 9 and named == {H_A, *H_HUB}
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 개수와 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"disc": ("#f2d27a", "#8a6a1a"), "wheel": ("#cbd5e1", "#475569"), "arm": ("#f59e0b", "#92400e"), "knob": ("#dc4a3a", "#7f1d1d"),
       "hub": ("#94a3b8", "#334155"), "ring": ("#dbe3ec", "#64748b"), "pin": ("#4f86c6", "#1e3a5f")}


def front(al, be=None):
    be = beta_of(al) if be is None else be
    atA = lambda g: put(g, al, A)                                               # noqa: E731
    return {"wheel": atA(wheel_plan()), "teeth": atA(teeth_marks()), "disc": put(b_plan(), be, B), "marks": put(marks_b(), be, B),
            "hub": circ(FL_R, B).difference(unary_union([circ(K.FIT_D / 2, K.hole(h)) for h in H_HUB])),
            "pin": atA(circ(PR, (RF, 0.0))), "arm": atA(arm_plan()), "knob": atA(knob_plan())}


def ring_2d(h):
    return circ(K.RING_OD / 2, K.hole(h)).difference(circ(K.SKEWER_D / 2, K.hole(h)))


def paint(f, g, arm=True):
    for k in ("wheel", "teeth", "disc", "marks", "hub"):
        f.path(g[k], *(COL["wheel"] if k in ("wheel", "teeth") else COL["disc"] if k in ("disc", "marks") else COL["hub"]), 1.0, 0.95)
    for h in H_HUB:
        f.path(ring_2d(h), *COL["ring"], 1.0)
        f.skewer_end(*K.hole(h), name="")
    if arm:
        f.path(g["arm"], *COL["arm"], 1.2, 0.45)                        # 비쳐 보이게: 뒤의 홈과 핀
        f.path(g["knob"], *COL["knob"], 1.0, 0.95)
    f.path(g["pin"], *COL["pin"], 1.0)
    f.path(ring_2d(H_A), *COL["ring"], 1.0)
    f.skewer_end(*A, name="")


def draw_assembly():
    al0, al1 = stops()
    f = K.Fig(1900, 930)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "핀이 한 바퀴에 홈 하나를 밀고, 홈이 끝난 높은 테가 핀을 막으면 멈춰요", "s", "start", px=True)
    for k, (al, t) in enumerate(((90.0 + 360.0 * 2 - 25.0, "핀이 홈을 미는 중"), (al1, "감기 끝: 높은 테가 핀을 막음"))):
        f.at(500 + 950 * k, 890, 4.3)
        f.board(cols=("C", "S"), rows=(1, 15))
        f.path(box(-88, 0, 88, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        paint(f, front(al))
        f.text(0, 188, t, "t")
        f.text(B[0] - 7.5, B[1] + 5, H_B, "hn")
        f.text(A[0] - 8, A[1] - 9, H_A, "hn")
        for h in H_HUB:
            c = K.hole(h)
            f.text(c[0] + (-9 if c[0] < 0 else 9), c[1] - 1.5, h, "hn")
        if k == 0:
            f.label(B[0] - 38, B[1] + 30, -92, 172, "홈 원판(홈 6개)", "end", "s")
            f.label(A[0] - 24, A[1] - 16, -92, 22, "감기 바퀴", "end", "s")
            p = pin_at(al)
            f.label(p[0], p[1], -92, 52, "핀", "end", "s")
            kn = pol(KN_D, al, A)
            f.label(kn[0], kn[1], 56, 26, "손잡이", "start", "s")
            f.label(B[0] + 12, B[1] + 14, 44, 172, "원판 통", "start", "s")
            f.arc_arrow(A[0], A[1], 30.0, 200.0, 270.0)
        else:
            p = pin_at(al)
            q = pol(RH - 3.0, HIGH0 + 33.0 + beta_of(al), B)
            f.label(q[0], q[1], 70, 36, "높은 테(핀을 막는 곳)", "start", "s")
            f.label(A[0] - 15, A[1] + 8, -92, 40, "손잡이 원판(비치게 그림)", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1500, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.4
    at = dict(wheel=(220, 320), disc=(680, 320), hub=(1100, 320), arm=(1360, 320))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - 240, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 42, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_A} mm 1개, {SK_B} mm 4개.", "멈춤 고리 4 mm 5개(공통 파일). 사서 더할 것은 없어요.", "홈 원판은 뒷면 빈칸이 위로 보이게 뽑아요. 조립할 때는 매끈한 면이 앞이에요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    wheel = [g["wheel"].difference(g["teeth"]), g["pin"]]
    disc = [g["disc"].difference(g["marks"]), g["hub"]]
    rings = [ring_2d(h) for h in H_HUB]
    arm = [g["arm"].difference(g["knob"].buffer(1.2, 16).difference(g["knob"])), ring_2d(H_A)]      # 손잡이 둘레에 틈을 두어 보이게
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=wheel, sk=[H_A]),
        dict(cap=T[2], old=wheel, new=disc, sk_old=[H_A]),
        dict(cap=T[3], old=[*wheel, *disc], new=rings, sk=list(H_HUB), sk_old=[H_A]),
        dict(cap=T[4], old=[*wheel, *disc, *rings], new=arm, sk_old=[H_A, *H_HUB]),
        dict(cap=T[5], old=[*wheel, *disc, *rings, *arm], sk_old=[H_A, *H_HUB], spin=[(A[0], A[1], 30.0, 200.0, 270.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "S"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    rg = lambda solid: dict(kind="ring", t=RING_T, solid=solid)                       # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[dict(kind="skewer", len=SK_A, at=H_A, solid=S_["바퀴 축 꼬치"]), pr("wheel", m["감기 바퀴"])]),
        dict(text=T[2], add=[pr("disc", m["홈 원판"]), pr("hub", S_["통"])]),
        dict(text=T[3], add=[*(dict(kind="skewer", len=SK_B, at=h, solid=S_[f"통 꼬치 {h}"]) for h in H_HUB), *(rg(S_[f"통 고리 {h}"]) for h in H_HUB)]),
        dict(text=T[4], add=[pr("arm", m["손잡이 원판"]), rg(S_["바퀴 축 고리"])]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
