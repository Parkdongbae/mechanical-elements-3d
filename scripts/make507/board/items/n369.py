# 369 사이클로이드 면 진자 — 출력만으로 만들기
# 매단 점 양쪽에 사이클로이드 꼴 뺨을 붙인다. 진자가 옆으로 가면 끈이 뺨에 감기며 흔들리는 길이가 짧아져, 추가 원이 아니라 사이클로이드를 그린다.
# 뺨이 있으면 크게 흔들든 작게 흔들든 한 번 오가는 시간이 같고(호이겐스), 뺨을 옆으로 빼면 보통 진자라서 크게 흔들 때 더 오래 걸린다.
# 원본: src/mm507/models/m369.ts, 설계표 docs/mm507-sheets/369.md. 굴림 원 반지름 30 mm, 끈 길이(추 가운데까지) 120 mm = 뺨 한쪽의 길이.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 매단 점 O = (0, 156). t = 굴림 각(라디안): 추가 t 에 있으면 끈은 t 까지 뺨에 감긴다.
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
X.PINCH_HAND = CP.HAND
import stroke_font as SF  # noqa: E402

NO = 369
NAME = "사이클로이드 면 진자"
MODEL = "m369"
DEG = math.pi / 180
RHO, GRAV = 1.24e-3, 9810.0

# ═════════════════ 사이클로이드와 끈 ═════════════════
A = 30.0                                                # 굴림 원 반지름
L = 4 * A                                               # 끈 길이(매단 점에서 추 가운데까지) = 뺨 반쪽 길이
OY = 156.0
ROPE_D = 1.0                                            # 끈 지름
TAU_END = 150 * DEG                                     # 뺨은 굴림 각 150도까지(그 너머 반 호는 판에 금으로 새김: 끝이 추에 16 mm 넘게 떨어지게)

# ═════════════════ 자리 ═════════════════
H_PEG = ["A1", "K1", "U1", "A8", "U8", "A15", "F15", "P15", "U15"]      # 뒤의 판
H_TIE = "N15"                                           # 끈을 감아 두는 꼬치
H_PINR, H_PINL = "P11", "F11"                           # 뺨을 붙드는 꼬치
R_B = 8.5                                              # 추 반지름
TOP_Y = 155.7                                           # 뺨 윗변
KNOT_Y = 4.7                                            # 추 가운데에서 매듭 자리까지
TIP_ROUND = 8.0                                         # 뺨 바깥 끝 모서리의 둥근 반지름

# ═════════════════ 앞뒤 ═════════════════
PAN = 4.0                                               # 판
ENG = 0.8
CZ0, CZ1 = 4.4, 20.0                                    # 뺨
ZS = 15.0                                               # 끈 면
BZ0, BZ1 = 8.0, 22.0                                    # 추
BLK_Z = 18.0                                            # 매단 토막 앞면
SLIT_Z = ZS - 0.6
BLK_HW = 7.0                                            # 매단 토막 반폭
# 열장 레일(가로)
RY, RN, RNH, RFL = 144.0, 3.0, 0.8, 2.6                 # 가운데 y, 목 반폭, 목 높이, 벌어지는 높이(45도)
RZ = PAN + RNH + RFL                                    # 레일 앞면 7.4
CL = 0.3
RX0, RX1 = 12.0, 58.0                                   # 레일의 가로 범위(오른쪽)

SK_PEG, SK_PIN, SK_TIE = 10, 30, 15
PIN_END = -K.BOARD_T + SK_PIN                           # 24
TIE_END = -K.BOARD_T + SK_TIE                           # 9


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=2.0):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def mirror(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


# ═════════════════ 사이클로이드 ═════════════════
def cyc_p(t):
    """뺨(끈 가운데가 닿는 곡선). t >= 0 은 오른쪽"""
    s = 1.0 if t >= 0 else -1.0
    u = abs(t)
    return (s * A * (u - math.sin(u)), OY - A * (1 - math.cos(u)))


def cyc_q(t):
    """추 가운데의 길"""
    s = 1.0 if t >= 0 else -1.0
    u = abs(t)
    return (s * A * (u + math.sin(u)), OY - A * (3 + math.cos(u)))


def face(t):
    """뺨의 겉면 = 가운데 선에서 끈 반지름만큼 뺨 쪽으로"""
    x, y = cyc_p(t)
    return (x + ROPE_D / 2 * math.cos(t / 2), y + ROPE_D / 2 * math.sin(t / 2))


def arc_q(phi):
    """뺨이 없을 때 추 가운데의 길(원). phi = 곧은 아래에서 잰 각(도)"""
    return (L * math.sin(phi * DEG), OY - L * math.cos(phi * DEG))


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def cheek_outline():
    """오른쪽 뺨"""
    pts = [face(t) for t in np.linspace(0.0, TAU_END, 201)]
    pts = [p for p in pts if p[1] <= TOP_Y]
    end = pts[-1]
    first = pts[0]
    raw = Polygon([(first[0], TOP_Y), *pts, (end[0], TOP_Y)])
    round_ = raw.buffer(-TIP_ROUND, 32).buffer(TIP_ROUND, 32)          # 바깥쪽 끝 모서리만 둥글게(꼭지 쪽은 그대로)
    cut = box(end[0] - 2 * TIP_ROUND, 0.0, end[0] + 1.0, TOP_Y + 1.0)
    return unary_union([raw.difference(cut), round_.intersection(cut)]).buffer(0.01).buffer(-0.01)


def rail_yz(c=0.0, depth=None):
    """레일 단면 (y, z). c = 틈. depth: 앞면 z"""
    z1 = RZ if depth is None else depth
    zn = PAN + RNH
    w = RN + c
    top = w + (z1 - zn)
    return Polygon([(RY - w, PAN - 0.3), (RY + w, PAN - 0.3), (RY + w, zn), (RY + top, z1), (RY - top, z1), (RY - w, zn)])


def along_x(section, x0, x1):
    return K.prism(section, 0.0, x1 - x0).rotate((90, 0, 90)).translate((x0, 0, 0))


RAIL_HALF = RN + (RZ - PAN - RNH)                       # 앞에서 본 레일 반폭


def rail_plan(side):
    g = box(RX0, RY - RAIL_HALF, RX1, RY + RAIL_HALF)
    return g if side > 0 else mirror(g)


@lru_cache(None)
def block_outline():
    return box(-BLK_HW, OY, BLK_HW, 170.0)


def slit_plan():
    return box(-0.6, OY - 1.0, 0.6, 171.0)


@lru_cache(None)
def panel_outline():
    return rounded(-112.0, K.BASE_TOP + 1.0, 112.0, 172.0, 5.0)


def panel_holes():
    return [K.hole(h) for h in (*H_PEG, H_TIE, H_PINR, H_PINL)]


def panel_plan():
    return panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()]))


MARKS = (10, 40, 60)                                    # 놓는 각(도)


@lru_cache(None)
def engraving():
    ln = lambda pts, w=1.0: LineString(pts).buffer(w / 2, 4)      # noqa: E731
    cyc = ln([cyc_q(float(t)) for t in np.linspace(-135 * DEG, 135 * DEG, 241)], 1.0)
    dash = unary_union([ln([arc_q(float(p)) for p in np.linspace(a, a + 2.6, 5)], 1.0) for a in np.arange(-63.0, 61.0, 4.2)])
    rest = [ln([(k * face(float(t))[0], face(float(t))[1]) for t in np.linspace(TAU_END, math.pi, 30)], 1.0) for k in (-1, 1)]
    out = [cyc, dash, *rest, ln([(-16.0, OY - L - R_B), (16.0, OY - L - R_B)], 1.0)]
    nums = []
    for p in MARKS:
        for s in (-1, 1):
            u = (s * math.sin(p * DEG), -math.cos(p * DEG))
            out.append(ln([(u[0] * 98, OY + u[1] * 98), (u[0] * 106, OY + u[1] * 106)], 1.2))
            nums.append(SF.text_shape(str(p), 5.0, u[0] * 90, OY + u[1] * 90 - 2.5, anchor="middle", spacing=4.0))
    keep = unary_union([rail_plan(1), rail_plan(-1), block_outline().buffer(0.5), *(circ(5.0, c) for c in panel_holes())])
    groove = unary_union(out).buffer(1.35, 8).buffer(-1.35, 8)          # 2 mm 보다 얇은 이랑은 함께 팜(두 금이 겹치는 곳은 한 줄)
    groove = unary_union([groove.difference(unary_union(nums).buffer(2.3)), *nums])      # 숫자는 메우지 않음
    return groove.difference(keep.buffer(2.0)).intersection(panel_outline().buffer(-2.2)).buffer(-0.2).buffer(0.2)


@lru_cache(None)
def bob_holes():
    """추의 구멍(제 좌표: 가운데 원점): 들여다보는 구멍과 매듭 자리, 끈이 들어가는 홈"""
    sight, knot = circ(1.0), circ(1.6, (0.0, KNOT_Y))
    slot = box(-0.6, KNOT_Y, 0.6, R_B + 1.0)
    return sight, knot, slot


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN) - K.prism(engraving(), PAN - ENG, PAN + 1.0)
    for s in (1, -1):
        r = along_x(rail_yz(), RX0, RX1)
        if s < 0:
            r = r.mirror((1.0, 0.0, 0.0))
        m += r
    m += K.prism(block_outline(), PAN - 0.01, BLK_Z)
    m -= K.prism(slit_plan(), SLIT_Z, BLK_Z + 1.0)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def cheek_solid(side):
    m = K.prism(cheek_outline(), CZ0, CZ1)
    m -= along_x(rail_yz(CL, RZ + CL), -5.0, RX1 + 0.2)
    m -= cyl(K.FIT_D / 2, CZ0 - 1.0, CZ1 + 1.0, K.hole(H_PINR), 64)
    return m if side > 0 else m.mirror((1.0, 0.0, 0.0))


@lru_cache(None)
def bob_local():
    """추(제 좌표: 가운데 원점, z 0 이 뒷면)"""
    h = BZ1 - BZ0
    sight, knot, slot = bob_holes()
    m = cyl(R_B, 0.0, h, n=128) - K.prism(sight, -1.0, h + 1.0) - K.prism(knot, -1.0, h + 1.0)
    return m - K.prism(slot, ZS - BZ0 - ROPE_D / 2 - 0.1, h + 1.0)


def bob_at(t):
    x, y = cyc_q(t)
    s = 1.0 if t >= 0 else -1.0
    return bob_local().rotate((0, 0, s * abs(t) / 2 / DEG)).translate((x, y, BZ0))


def rope_pts(t):
    """끈의 가운데 선(세계 xy): 감는 꼬치, 매단 토막 위, 매단 점, 뺨, 추의 매듭"""
    peg = K.hole(H_TIE)
    qx, qy = cyc_q(t)
    s = 1.0 if t >= 0 else -1.0
    a = s * abs(t) / 2
    knot = (qx - KNOT_Y * math.sin(a), qy + KNOT_Y * math.cos(a))
    wrap = [cyc_p(float(u)) for u in np.linspace(0.0, t, 24)] if abs(t) > 1e-6 else [(0.0, OY)]
    top = (peg[0], peg[1] + K.SKEWER_D / 2 + ROPE_D / 2)
    return [top, (BLK_HW + 1.5, 170.9), (0.0, 170.9), *wrap, knot]


def rope_solid(t):
    ball = mf.Manifold.sphere(ROPE_D / 2 - 0.05, 12)
    pts = [(x, y, ZS) for x, y in rope_pts(t)]
    pts[0] = (pts[0][0], pts[0][1], 7.0)                  # 감는 꼬치 자리
    out = mf.Manifold()
    for a, b in zip(pts, pts[1:]):
        out += mf.Manifold.batch_hull([ball.translate(a), ball.translate(b)])
    return out


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics(cheeks=True):
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "감는 꼬치": sk(K.hole(H_TIE), -K.BOARD_T, TIE_END)}
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    if cheeks:
        d["오른뺨"], d["왼뺨"] = cheek_solid(1), cheek_solid(-1)
        d["오른뺨 꼬치"] = sk(K.hole(H_PINR), -K.BOARD_T, PIN_END)
        d["왼뺨 꼬치"] = sk(K.hole(H_PINL), -K.BOARD_T, PIN_END)
    return d


def movers(t):
    return {"추": bob_at(t), "끈": rope_solid(t)}


T_BIG, T_SMALL = math.pi / 2, 40 * DEG
ASM = 0.0
POSES = [float(v) for v in np.linspace(-110 * DEG, 110 * DEG, 23)]


# ═════════════════ 추가 닿는 자리 ═════════════════
def stoppers(e=0.0):
    """추의 옆에 있는 굳은 것(앞에서 본 모양, 둘레로 e 통통)"""
    g = unary_union([cheek_outline(), mirror(cheek_outline()), block_outline()])
    return g.buffer(e, 8) if e else g


@lru_cache(None)
def _stop_cached(e):
    return stoppers(e)


def clearance(x, y, e=0.0):
    return _stop_cached(e).distance(Point(x, y)) - (R_B + e)


def reach_q(t):
    """끈을 팽팽히 한 추 가운데: 뺨 끝(TAU_END)까지는 사이클로이드, 그 너머는 뺨 끝을 가운데로 도는 원(t 가 늘면 끈이 눕는다)"""
    u = abs(t)
    if u <= TAU_END:
        return cyc_q(t)
    cx, cy = cyc_p(TAU_END)
    r = L - 4 * A * (1 - math.cos(TAU_END / 2))
    x, y = cx + r * math.sin(u / 2), cy - r * math.cos(u / 2)
    return (x if t >= 0 else -x, y)


def reach_gap(e=0.0):
    """끈을 팽팽히 한 채 뺨 끝에서 끈이 가로가 될 때까지 옮길 때 추와 굳은 것의 가장 좁은 틈"""
    return min(clearance(*reach_q(float(t)), e) for t in np.linspace(0.0, math.pi, 721))


def first_hit(p0, p1, e):
    """추를 p0 에서 p1 로 곧게 밀 때 처음 닿기까지의 몫(0..1)"""
    n = 200
    last = 0.0
    for k in range(n + 1):
        f = k / n
        if clearance(p0[0] + f * (p1[0] - p0[0]), p0[1] + f * (p1[1] - p0[1]), e) <= 0:
            a, b = last, f
            for _ in range(20):
                m = (a + b) / 2
                a, b = (m, b) if clearance(p0[0] + m * (p1[0] - p0[0]), p0[1] + m * (p1[1] - p0[1]), e) > 0 else (a, m)
            return a
        last = f
    return 1.0


# ═════════════════ 흔들리는 시간 ═════════════════
def path_offset(d_rope=ROPE_D, length=L, face_e=0.0):
    """끈 굵기·길이·뺨 크기가 어긋날 때 추 가운데의 길(오른쪽 반): (t, x, y) 줄. 뺨 겉면에 face_e 만큼 살이 붙고 끈 지름이 d_rope"""
    ts = np.linspace(0.0, 2.6, 2601)
    off = face_e + (ROPE_D - d_rope) / 2                 # 끈 가운데가 그린 선에서 뺨 바깥(-N) 쪽으로 밀린 양
    c = np.array([cyc_p(float(t)) for t in ts])
    n = np.stack([np.cos(ts / 2), np.sin(ts / 2)], 1)
    c = c - off * n                                     # 꼭지에서는 끈이 홈 가운데를 지남
    c[:, 0] = np.maximum(c[:, 0], 0.0)
    arc = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))])
    tg = np.stack([np.sin(ts / 2), -np.cos(ts / 2)], 1)
    q = c + (length - arc)[:, None] * tg
    return ts, q


def period(xy, x_amp, kind_r=R_B):
    """추 길(맨 아래부터의 점들)에서 가로 x_amp 에서 놓았을 때 한 번 오가는 시간 s. 둥근 추의 도는 몫을 넣음"""
    q = np.asarray(xy, float)
    s_all = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    ang_all = np.unwrap(np.arctan2(np.gradient(q[:, 1]), np.gradient(q[:, 0])))
    turn_all = np.gradient(ang_all, s_all)
    k = int(np.searchsorted(q[:, 0], x_amp))
    f = (x_amp - q[k - 1, 0]) / (q[k, 0] - q[k - 1, 0])
    q = np.vstack([q[:k], q[k - 1] + f * (q[k] - q[k - 1])])
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    y_a = q[-1, 1]
    u = np.linspace(0, math.pi / 2, 2001)
    sm = s[-1] * np.sin((u[:-1] + u[1:]) / 2)
    y = np.interp(sm, s, q[:, 1])
    w = 1.0 + 0.5 * kind_r ** 2 * np.interp(sm, s_all, turn_all) ** 2          # 추가 도는 몫
    drop = np.maximum(y_a - y, 1e-9)
    ds = s[-1] * np.cos((u[:-1] + u[1:]) / 2) * np.diff(u)
    return float(4 * np.sum(ds * np.sqrt(w / (2 * GRAV * drop))))


def x_of_phi(phi):
    return L * math.sin(phi * DEG)


@lru_cache(None)
def cyc_table(d_rope=ROPE_D, length=L, face_e=0.0):
    return path_offset(d_rope, length, face_e)[1]


@lru_cache(None)
def circle_table():
    return np.array([arc_q(float(p)) for p in np.linspace(0.0, 80.0, 4001)])


def cyc_period(phi, **kw):
    return period(cyc_table(**kw), x_of_phi(phi))


def arc_period(phi):
    return period(circle_table(), x_of_phi(phi))


def deviation(**kw):
    """설계한 사이클로이드에서 벗어나는 크기(t 90도까지, mm)"""
    ts, q = path_offset(**kw)
    ref = LineString([cyc_q(float(t)) for t in np.linspace(0, 2.6, 1500)])
    return max(ref.distance(Point(*p)) for t, p in zip(ts[::40], q[::40]) if t <= math.pi / 2 + 1e-6)


PT = {p: (cyc_period(p), arc_period(p)) for p in (10, 30, 50)}
T0 = 2 * math.pi * math.sqrt(L / GRAV)


# ═════════════════ 끼임 ═════════════════
def _fat(e):
    return lambda g: g.buffer(e, 8) if e else g


def fix_bodies(e, cheeks=True, pins=True, right=True):
    fat = _fat(e)
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "본": ("fix", fat(panel_outline()), PAN),
         "오른 레일": ("fix", fat(rail_plan(1)), RZ),
         "왼 레일": ("fix", fat(rail_plan(-1)), RZ),
         "매단 토막": ("fix", fat(block_outline()), BLK_Z),
         "감는 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, K.hole(H_TIE))), TIE_END)}
    if cheeks:
        d["왼뺨"] = ("fix", fat(mirror(cheek_outline())), CZ1)
        if right:
            d["오른뺨"] = ("fix", fat(cheek_outline()), CZ1)
        d["왼뺨 꼬치"] = ("fix", fat(circ(K.SKEWER_D / 2, K.hole(H_PINL))), PIN_END)
        if pins:
            d["오른뺨 꼬치"] = ("fix", fat(circ(K.SKEWER_D / 2, K.hole(H_PINR))), PIN_END)
    return d


def bob_bodies(e, cheeks):
    return {**fix_bodies(e, cheeks), "추": ("b", circ(R_B + e, n=128), BZ1)}


SAME = "추는 끈에 매달려 손으로 옮기는 것이라 길 모양은 출력 오차와 상관없고, 닿아 멎는 자리만 바뀜"


def swing_cheek():
    def fn(t, e):
        return {"b": (0.0, reach_q(t))}
    return X.Path("추를 잡고 끈을 팽팽히 한 채 끈이 가로가 될 때까지 흔들기", fn, -math.pi, math.pi, "swing", same=SAME)


def swing_plain():
    def fn(p, e):
        return {"b": (0.0, arc_q(p))}
    return X.Path("뺨을 뺀 뒤 추를 잡고 원을 따라 흔들기", fn, -63.0, 63.0, "swing", same=SAME)


UP_X = (0.0, 20.0, 40.0, 60.0)                          # 위로 미는 길의 가로 자리(왼쪽은 대칭)
SIDE_Y = (60.0, 82.0, 90.0, 96.0, 100.0, 112.0)         # 옆으로 미는 길의 높이(뺨 밑을 스치는 82에서 100 을 촘촘히)
SLANT = ((0.0, 100.0, -10.0), (0.0, 110.0, -20.0))       # 비스듬히 미는 길: (처음 x, y, 올라가는 각 도)


def reach_t(value, k):
    """끈이 뺨에 감겨 추 가운데가 갈 수 있는 끝(사이클로이드) 위에서 가로(k=0) 또는 세로(k=1)가 value 인 t"""
    a, b = 0.0, math.pi
    for _ in range(50):
        m = (a + b) / 2
        a, b = (m, b) if cyc_q(m)[k] < value else (a, m)
    return a


def push_up(x):
    """끈을 늦추고 추를 곧게 위로 밀기(팽팽한 끈의 끝인 사이클로이드에서 시작)"""
    y0 = cyc_q(reach_t(x, 0))[1]

    @lru_cache(None)
    def y1(e):
        return y0 + first_hit((x, y0), (x, 140.0), e) * (140.0 - y0)

    def fn(f, e):
        return {"b": (0.0, (x, y0 + f * (y1(e) - y0)))}
    return X.Path(f"끈을 늦추고 가로 {x:g} 자리에서 추를 곧게 위로 밀기", fn, 0.0, 1.0, "swing", same=SAME)


def push_side(y):
    """끈을 늦추고 추를 옆으로 밀기"""
    far = cyc_q(reach_t(y, 1))[0] if y < cyc_q(TAU_END)[1] else 100.0

    @lru_cache(None)
    def x1(e):
        return far * first_hit((0.0, y), (far, y), e)

    def fn(f, e):
        return {"b": (0.0, (f * x1(e), y))}
    return X.Path(f"끈을 늦추고 높이 {y:g} 에서 추를 옆으로 밀기", fn, 0.0, 1.0, "swing", same=SAME)


def push_slant(x0, y0, deg):
    """끈을 늦추고 추를 비스듬히 밀기"""
    p1 = (x0 + 110.0 * math.cos(deg * DEG), y0 + 110.0 * math.sin(deg * DEG))

    @lru_cache(None)
    def k(e):
        return first_hit((x0, y0), p1, e)

    def fn(f, e):
        return {"b": (0.0, (x0 + f * k(e) * (p1[0] - x0), y0 + f * k(e) * (p1[1] - y0)))}
    return X.Path(f"끈을 늦추고 높이 {y0:g} 가운데에서 {deg:g}도 쪽으로 비스듬히 밀기", fn, 0.0, 1.0, "swing", same=SAME)


@lru_cache(None)
def nip(which):
    """which 1: 뺨을 끼운 진자, 0: 뺨을 뺀 진자, 2: 오른 뺨을 손으로 밀어 넣고 빼기"""
    if which == 2:
        def bodies(e):
            fat = _fat(e)
            return {**fix_bodies(e, True, pins=False, right=False), "오른뺨 밀기": ("c", fat(cheek_outline()), CZ1),
                    "매단 추": ("fix", fat(circ(R_B, cyc_q(0.0))), BZ1)}

        def fn(f, e):
            return {"c": (0.0, (90.0 - f, 0.0))}
        path = X.Path("오른 뺨을 잡고 옆에서 끝까지 밀어 넣고 빼기", fn, 0.0, 90.0, "swing", same="레일을 따라 손으로 미는 길이라 출력 오차와 상관없음")
        return X.Pinch(bodies, [path], plays={"c": [(0.0, 0.0, CL), (0.0, 0.0, -CL)]}, skip={}, rules=True, confirm=X.no_finger(slide_solids))
    cheeks = bool(which)
    paths = [swing_cheek(), *(push_up(x) for x in UP_X), *(push_side(y) for y in SIDE_Y), *(push_slant(*q) for q in SLANT)] if cheeks else [swing_plain()]
    return X.Pinch(lambda e: bob_bodies(e, cheeks), paths, no_play={"b": "끈에 매달려 자유롭게 움직임(손으로 옮기는 길을 여럿 줌)"},
                   rules=True, confirm=X.no_finger(lambda name, t, e: bob_solids(cheeks, name, t, e)))


def bob_solids(cheeks, name, t, e):
    st = list(statics(cheeks).values())
    if "원을 따라" in name:
        x, y = arc_q(t)
        b = bob_local().translate((x, y, BZ0))
    elif "흔들기" in name:
        b = bob_local().translate((*reach_q(t), BZ0))
    else:
        return [*st, bob_local().translate((0, 40.0, BZ0))] if False else st
    return [*st, b]


def slide_solids(name, f, e):
    st = statics(True)
    out = [v for k, v in st.items() if k not in ("오른뺨", "오른뺨 꼬치")]
    return [*out, cheek_solid(1).translate((90.0 - f, 0.0, 0.0)), bob_at(0.0)]


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="369-panel.stl", label="뒤의 본(사이클로이드 금과 원 금을 새기고, 매단 토막과 레일이 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="369-cheek-right.stl", label="오른 뺨(사이클로이드 꼴)", count=1, make=lambda: flat_make(cheek_solid(1).rotate((180, 0, 0))),
         pose="앞면을 바닥에 놓고 홈이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 금색"),
    dict(file="369-cheek-left.stl", label="왼 뺨(사이클로이드 꼴)", count=1, make=lambda: flat_make(cheek_solid(-1).rotate((180, 0, 0))),
         pose="앞면을 바닥에 놓고 홈이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 금색"),
    dict(file="369-bob.stl", label="추(가운데 들여다보는 구멍)", count=1, make=lambda: flat_make(bob_local()),
         pose="둥근 면을 바닥에 놓고 끈 홈이 위로 가게 뽑아요. 채움 100퍼센트"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_PEG), use="본을 뒤판에", at=list(H_PEG)),
    dict(len=SK_PIN, count=2, use="뺨이 밀려 나오지 않게", at=[H_PINR, H_PINL]),
    dict(len=SK_TIE, count=1, use="끈을 감아 두는 꼬치", at=[H_TIE]),
]
RINGS = {}
CORD_CM = 25
BUY = [("끈(지름 1 mm 안팎의 늘어나지 않는 면실이나 연줄. 굵기 0.8에서 1.2 mm)", f"{CORD_CM} cm 1줄")]
CUT_TXT = f"{SK_PEG} mm {len(H_PEG)}개, {SK_PIN} mm 2개, {SK_TIE} mm 1개"

GUIDE = dict(
    principle="추를 끈에 매달고 매단 점 양쪽에 사이클로이드 꼴 뺨을 붙였어요. 추가 옆으로 가면 끈이 뺨에 감기며 흔들리는 끈이 점점 짧아져서, 추는 원이 아니라 사이클로이드를 그려요. "
              "사이클로이드를 따라 움직이는 추는 크게 흔들든 작게 흔들든 한 번 오가는 시간이 같아요. 뺨을 옆으로 빼면 보통 진자가 되어, 크게 흔들 때 조금 더 오래 걸려요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 끈 {CORD_CM} cm 도 준비해요.",
        f"본을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"오른 뺨의 뒷면 홈을 오른쪽 레일 끝에 맞추고 왼쪽으로 끝까지 밀어 넣어요. {SK_PIN} mm 꼬치 1개를 {H_PINR} 구멍에 뒤판 뒷면까지 꽂아 붙들어요. 왼 뺨도 왼쪽에서 밀어 넣고 {SK_PIN} mm 꼬치 1개를 {H_PINL} 구멍에 꽂아요.",
        f"{SK_TIE} mm 꼬치 1개를 {H_TIE} 구멍에 끝까지 꽂아요. 끈 {CORD_CM} cm의 한 끝에 굵은 매듭을 짓고, 추의 작은 둥근 자리에 매듭을 넣고 끈은 홈으로 빼요.",
        "끈의 다른 끝을 두 뺨 사이로 올려 매단 토막의 좁은 홈에 앞에서 끼우고, 오른쪽의 꼬치에 감아 둬요. 추 아래 끝이 본의 맨 아래 짧은 금에 오게 감는 길이를 맞춰요.",
        "큰 눈금 40에서 추를 놓아 뒤의 사이클로이드 금을 따라가는지 보고, 20번 오가는 시간을 재요. 작은 눈금 10에서도 재서 견줘요.",
        f"두 뺨의 꼬치를 뽑고 뺨을 옆으로 밀어 빼요. 이제 보통 진자예요. 눈금 10과 60에서 놓아 20번 오가는 시간을 다시 재요.",
    ],
    ask=["뺨이 있을 때, 눈금 10에서 놓은 것과 40에서 놓은 것의 20번 오가는 시간은 어떻게 달랐나요?",
         "뺨을 뺐을 때는 눈금 10과 60의 시간이 어떻게 달랐나요? 추의 길이 뒤의 원 금과 사이클로이드 금 가운데 어느 것을 따라갔나요?",
         "끈이 뺨에 감기면 흔들리는 끈의 길이가 어떻게 달라지나요? 그것이 크게 흔들 때의 시간에 어떤 도움이 될까요?"],
    simplify=[
        "원래 그림의 세모 버팀 틀 대신, 뺨을 판에 새긴 열장 레일에 끼우고 꼬치로 붙들었어요. 뺨은 옆으로 빼서 보통 진자와 견줄 수 있어요.",
        "뺨은 사이클로이드 반쪽의 앞부분(굴림 각 150도)까지만 만들고, 나머지 끝은 본에 금으로 새겼어요. 뺨과 새긴 금을 이어 잰 길이가 끈 길이 120 mm 와 같아요. 끝을 줄인 까닭은 추와 뺨 끝 사이에 손가락이 끼지 않게 하려는 거예요.",
        "뒤의 본에 사이클로이드 금(실선)과 원 금(점선)을 함께 새겼어요. 두 금은 눈금 40에서 1.5 mm 만 떨어져 거의 한 줄로 파이고, 바깥 끝으로 갈수록 갈라져요(눈금 60 쪽에서 4 mm 남짓).",
        f"셈으로는 뺨이 있으면 20번 오가는 시간이 눈금 10과 40에서 모두 약 {20 * cyc_period(40):.1f}초이고, 뺨이 없으면 눈금 10에서 약 {20 * arc_period(10):.1f}초, 눈금 60에서 약 {20 * arc_period(60):.1f}초예요. 손으로 재면 0.2초쯤 어긋날 수 있어 여러 번 재요.",
        "공기와 끈의 마찰 때문에 흔들림은 차츰 작아져요. 흔들림이 줄어도 뺨이 있으면 시간이 거의 그대로예요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 추는 속을 꽉 채워(채움 100퍼센트) 뽑아야 잘 흔들려요. "
         "끈 길이가 조금만 달라도 시간이 바뀌니 맨 아래 금에 잘 맞춰요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def stress_rows():
    H = X.HOLD
    arm = RY - RAIL_HALF - cyc_p(TAU_END)[1]                    # 뺨의 아래 끝에서 레일 아래 끝까지
    f_lip = H * (1.0 + arm / (2 * RAIL_HALF))                   # 레일 위아래 턱이 나눠 받는 힘(더 센 쪽)
    le, over = 30.0, RZ - PAN - RNH                             # 힘이 실리는 길이, 턱이 내민 길이
    lip_h = RZ + CL - CZ0
    pin_arm = CZ1
    return [("뺨의 아래 먼 끝을 앞으로 50 뉴턴: 뺨의 열장 턱(길이 30 mm 만 침)", 6 * f_lip * over / 2 / (le * lip_h ** 2), X.LIM_P),
            ("같은 힘: 본의 열장 레일 턱", 6 * f_lip * over / 2 / (le * over ** 2), X.LIM_P),
            ("같은 힘: 레일 목을 앞으로 당김(층 사이)", f_lip / (le * 2 * RN), X.LIM_X),
            ("뺨 꼬치(뺨을 옆으로 50 뉴턴, 레일 밖 틈 0.4 를 건너 굽힘)", X.skewer(H, 2 * (CZ0 - PAN) + 1.0, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("뺨 꼬치 튀어나온 끝(50 뉴턴)", X.skewer(H, PIN_END - CZ1, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("감는 꼬치(끝을 50 뉴턴)", X.skewer(H, TIE_END - PAN, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("매단 토막 반쪽(옆으로 50 뉴턴, 뿌리)", 6 * H * (BLK_Z - PAN) / (14.0 * (BLK_HW - 0.6) ** 2), X.LIM_X),
            ("추의 매듭 자리 위 살(끈을 50 뉴턴)", H / 2 / ((R_B - KNOT_Y - 1.6) * (BZ1 - BZ0)), X.LIM_P)]


def anchors():
    pegs = [K.hole(h) for h in H_PEG]
    xe, ye = face(TAU_END)
    pts = {"뺨 아래 끝": [(xe, ye, CZ1), (-xe, ye, CZ1)], "뺨 위 끝": [(xe, TOP_Y, CZ1), (-xe, TOP_Y, CZ1)],
           "매단 토막": [(0.0, 170.0, BLK_Z)], "뺨 꼬치": [(*K.hole(H_PINR), PIN_END), (*K.hole(H_PINL), PIN_END)], "감는 꼬치": [(*K.hole(H_TIE), TIE_END)]}
    return X.anchor_pull(panel_outline(), pegs, pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def bob_(t):
        x, y = cyc_q(t)
        return [np.array((x + dx, y + dy, BZ1 + 0.05)) for dx in (-5.0, 5.0) for dy in (-5.0, 0.0, -3.0)]

    def cheek_(t):
        return [np.array((s * face(float(u))[0] + s * 2.0, face(float(u))[1] + 1.0, CZ1 + 0.05)) for s in (-1, 1) for u in np.linspace(0.8, 3.0, 8)]

    def cord_(t):
        p = rope_pts(t)
        a, b = np.array(p[-2]), np.array(p[-1])
        return [np.array((*(a + f * (b - a)), ZS + ROPE_D / 2 + 0.05)) for f in (0.15, 0.4, 0.65)]

    def solids(t):
        return [m for n, m in {**statics(), **movers(t)}.items() if n not in ("뒤판", "끈")]
    eye = X.model_eye((0.0, 1.85, 5.9), (0.0, 1.85, 0.0), (0.0, 92.5, ZS), 50.0)
    return X.seen({"추": bob_, "뺨": cheek_, "끈": cord_}, solids, [-T_BIG, -T_SMALL, 0.0, T_SMALL, T_BIG], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [*H_PEG, H_PINR, H_PINL, H_TIE]
    po = panel_outline().bounds
    bob_low = cyc_q(0.0)[1] - R_B
    xmax = x_of_phi(60) + R_B
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 본과 뺨은 바닥판 윗면 위, 추는 바닥판에서 16 mm 넘게 위",
             all(K.name_of(*K.hole(h)) == h for h in holes) and po[1] >= K.BASE_TOP and po[3] <= K.BOARD_Y[1] and face(TAU_END)[1] > K.BASE_TOP
             and all(panel_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes()) and bob_low - K.BASE_TOP >= 16.0 and xmax <= K.BOARD_X[1] + 0.5,
             f"본 {po[0]:.0f}에서 {po[2]:.0f}, 세로 {po[1]:.0f}에서 {po[3]:.0f}. 뺨 아래 끝 {face(TAU_END)[1]:.1f}, 추 바닥이 가장 낮을 때 {bob_low:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 눈금 60의 추 바깥 {xmax:.1f} mm")
    half = math.fsum(math.dist(cyc_p(float(a)), cyc_p(float(b))) for a, b in zip(np.linspace(0, math.pi, 2001)[:-1], np.linspace(0, math.pi, 2001)[1:]))
    lens = []
    for t in (0.0, T_SMALL, T_BIG, 2.0):
        w = math.fsum(math.dist(cyc_p(float(a)), cyc_p(float(b))) for a, b in zip(np.linspace(0, t, 1001)[:-1], np.linspace(0, t, 1001)[1:]))
        lens.append(w + math.dist(cyc_p(t), cyc_q(t)))
    rows.add("사이클로이드와 끈 길이: 끈 길이는 굴림 원 지름의 2배이고 뺨 한쪽 길이와 같음, 어느 자리에서나 감긴 길이와 곧은 길이의 합이 일정",
             abs(half - L) < 0.01 and max(abs(v - L) for v in lens) < 0.01,
             f"굴림 원 반지름 {A:g}, 뺨 한쪽 길이 {half:.2f}, 끈 길이 {L:g} mm. 합 " + ", ".join(f"{v:.2f}" for v in lens))
    d_arc = [LineString([arc_q(float(p)) for p in np.linspace(0, 70, 1401)]).distance(Point(*cyc_q(float(t)))) for t in (T_SMALL, T_BIG, 2 * math.pi / 3)]
    dv = dict(nom=deviation(), thin=deviation(d_rope=0.8), thick=deviation(d_rope=1.2), big=deviation(face_e=0.3), small=deviation(face_e=-0.3),
              long=deviation(length=L + 2.0), short=deviation(length=L - 2.0))
    rows.add("추의 길: 설계대로면 사이클로이드 금 위, 끈 굵기 0.8에서 1.2, 뺨 겉 0.3 크고 작아도 2 mm 안", dv["nom"] < 0.05 and max(dv[k] for k in ("thin", "thick", "big", "small")) < 2.0,
             f"벗어남 mm: 설계 {dv['nom']:.2f}, 끈 0.8 {dv['thin']:.2f}, 끈 1.2 {dv['thick']:.2f}, 뺨 0.3 큼 {dv['big']:.2f}, 0.3 작음 {dv['small']:.2f}. 끈 길이 2 mm 길면 {dv['long']:.2f}, 짧으면 {dv['short']:.2f}. "
             f"원 금과 떨어진 거리(눈금 20 쪽, 40, 그 위 t 120도) " + ", ".join(f"{v:.2f}" for v in d_arc))
    n20 = lambda v: 20 * v                                                       # noqa: E731
    err = {nm: [n20(cyc_period(p, **kw)) for p in (10, 30, 40)] for nm, kw in (("설계", {}), ("끈 0.8", dict(d_rope=0.8)), ("끈 1.2", dict(d_rope=1.2)), ("뺨 0.3 큼", dict(face_e=0.3)), ("뺨 0.3 작음", dict(face_e=-0.3)))}
    arcs = [n20(arc_period(p)) for p in (10, 30, 40, 50, 60)]
    cyc = [n20(cyc_period(p)) for p in (10, 30, 40, 50)]
    rows.add("요점: 뺨이 있으면 흔들림 폭에 상관없이 시간이 거의 같고(10, 30, 50에서 차이 0.5퍼센트 아래), 뺨이 없으면 크게 흔들 때 오래 걸림",
             (max(cyc) - min(cyc)) / min(cyc) < 0.005 and arc_period(50) / arc_period(10) > 1.04,
             f"20번 오가는 시간 초(둥근 추의 도는 몫 넣음, 눈금은 곧은 아래에서 잰 각을 가로 자리로): 뺨 있음 10 {cyc[0]:.2f}, 30 {cyc[1]:.2f}, 40 {cyc[2]:.2f}, 50 {cyc[3]:.2f}. "
             f"뺨 없음 10 {arcs[0]:.2f}, 30 {arcs[1]:.2f}, 40 {arcs[2]:.2f}, 50 {arcs[3]:.2f}, 60 {arcs[4]:.2f}. 점 추의 셈값 {20 * T0:.2f}. "
             + ". ".join(f"{k}: " + ", ".join(f"{v:.2f}" for v in q) for k, q in err.items() if k != "설계"))
    gaps = [reach_gap(e) for e in X_E]
    rows.add("추를 끈이 닿는 끝까지 당겨도 뺨에 안 닿고, 뺨과 16 mm 넘게 떨어짐(손가락이 안 끼임)", min(gaps) >= 16.0,
             f"끈을 팽팽히 한 채 가장 좁은 틈: {', '.join(f'{v:.1f}' for v in gaps)} mm(둘레 0, 0.3 크게, 0.3 작게). 눈금 40(t 90도)에서는 {clearance(*cyc_q(T_BIG)):.1f} mm. "
             f"앞뒤 틈: 추 뒤와 본 {BZ0 - PAN:.1f}, 추 뒤와 레일 {BZ0 - RZ:.1f} mm")
    jobs = [*X.pinch_jobs("nip(1)", 6), *X.pinch_jobs("nip(0)", 1), *X.pinch_jobs("nip(2)", 1)]
    J, cpu = X.run_jobs(__file__, jobs)
    m1 = nip(1).merge([J[j] for j in X.pinch_jobs("nip(1)", 6)])
    rows.pinch(m1, "손가락 끼임(뺨 있음): 추를 흔들고, 위로 밀고, 옆으로 밀 때. 뒤판, 바닥판, 본, 레일, 매단 토막, 뺨, 꼬치")
    rows.pinch(nip(0).merge([J[j] for j in X.pinch_jobs("nip(0)", 1)]), "손가락 끼임(뺨을 뺌): 추를 원을 따라 흔들 때")
    rows.pinch(nip(2).merge([J[j] for j in X.pinch_jobs("nip(2)", 1)]), "손가락 끼임(오른 뺨을 밀어 넣고 뺄 때, 뺨 꼬치를 뽑은 채)")
    rows.add(f"끈이 뺨을 무는 자리: 추를 손 10 뉴턴으로 당겨도 끈과 뺨 사이의 손가락은 {X.PINCH_LIM:.1f} 뉴턴 아래(끈 두 가닥을 다 더한 윗값)", 2 * X.PINCH_HAND <= X.PINCH_LIM,
             "끈의 당김은 손이 당기는 힘을 넘지 않아, 끈이 손가락을 뺨에 누르는 힘은 두 가닥을 더해도 20 뉴턴 이하. 끈은 휘어서 굳은 몸으로는 셈하지 않음. 가만히 흔들릴 때의 당김은 추 무게쯤인 0.05 뉴턴 안팎")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 뺨은 앞으로 당겨도 열장 레일이 잡고, 옆으로만 빠지게 꼬치로 붙듦")
    rows.pegs(anchors(), len(H_PEG))
    v, who, n = X.overlap(statics(), lambda a: {"추": bob_at(a)}, POSES)
    v2, who2, _ = X.overlap(statics(), lambda a: {"끈": rope_solid(a)}, POSES)
    plain = max(X.hit(bob_local().translate((*arc_q(float(p)), BZ0)), o) for p in np.linspace(-60, 60, 13) for o in statics(False).values())
    rows.add("실제 입체끼리 겹침 0(뺨 있음 23자세, 뺨 없음 13자세, 끈은 고정 부품과)", v <= X.TOL_V and plain <= X.TOL_V and v2 <= X.TOL_V,
             f"추 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 뺨 없음 {plain:.4f}, 끈 {v2:.4f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    slide = max(X.slide_in(cheek_solid(s), [statics()["본"], statics()["뒤판"], bob_at(0.0)], (s, 0, 0), 90.0, 2.0) for s in (1, -1))
    rows.add("뺨이 레일을 타고 옆으로 들어가고 빠지며 걸리는 데 없음(레일 틈 0.3)", slide <= X.TOL_V, f"겹침 최대 {slide:.4f} 세제곱 mm")
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 30.0) for h in H_PEG),
             ("오른뺨", S0["오른뺨"], (1, 0, 0), 90.0), ("오른뺨 꼬치", S0["오른뺨 꼬치"], z, 40.0),
             ("왼뺨", S0["왼뺨"], (-1, 0, 0), 90.0), ("왼뺨 꼬치", S0["왼뺨 꼬치"], z, 40.0),
             ("감는 꼬치", S0["감는 꼬치"], z, 30.0), ("추", bob_at(0.0), z, 30.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(끈은 손으로 걺)", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG <= PAN and PIN_END - CZ1 >= 3.0 and TIE_END - PAN >= 4.0 and K.hole(H_TIE)[1] - K.SKEWER_D / 2 - TOP_Y >= 1.0)
    rows.add("꼬치 길이 5 mm 단위, 뺨 꼬치는 3 mm 넘게 튀어나와 손톱으로 뽑고, 감는 꼬치가 뺨 윗변 위", ok_len,
             f"{CUT_TXT}. 뺨 꼬치 앞 끝 {PIN_END:g}(뺨 앞면 {CZ1:g}), 감는 꼬치 앞 끝 {TIE_END:g}, 뺨 윗변과 감는 꼬치 틈 {K.hole(H_TIE)[1] - K.SKEWER_D / 2 - TOP_Y:.1f} mm, 끈 {CORD_CM} cm")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b[0] for b in BUY]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes) and f"{CORD_CM} cm" in " ".join(T)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


X_E = (0.0, 0.3, -0.3)


# ═════════════════ 그림 ═════════════════
COL = dict(cheek=("#e8b339", "#8a6116"), bob=("#d9a531", "#7a5a12"), block=("#cbd5e1", "#475569"), rail=("#cbd5e1", "#475569"))
ROPE_COL = "#4a2f1d"


def front(t):
    x, y = cyc_q(t)
    s = 1.0 if t >= 0 else -1.0
    sight, knot, slot = bob_holes()
    bob = circ(R_B).difference(unary_union([sight, knot, slot]))
    bob = affinity.translate(affinity.rotate(bob, s * abs(t) / 2 / DEG, origin=(0, 0)), x, y)
    return dict(panel=panel_plan(), eng=engraving(), rails=unary_union([rail_plan(1), rail_plan(-1)]), block=block_outline().difference(slit_plan()),
                cheeks=unary_union([cheek_outline().difference(K.fit_hole(*K.hole(H_PINR))), mirror(cheek_outline()).difference(K.fit_hole(*K.hole(H_PINL)))]),
                pins=unary_union([circ(K.SKEWER_D / 2, K.hole(H_PINR)), circ(K.SKEWER_D / 2, K.hole(H_PINL))]), tie=circ(K.SKEWER_D / 2, K.hole(H_TIE)),
                bob=bob, rope=LineString(rope_pts(t)).buffer(ROPE_D / 2 + 0.15, 8))


def draw_mech(f, g, cheeks=True):
    f.path(g["rails"], *COL["rail"], 0.9)
    if cheeks:
        f.path(g["cheeks"], *COL["cheek"], 1.0, 0.95)
    f.path(g["block"], *COL["block"], 1.0)
    f.path(g["rope"], ROPE_COL, ROPE_COL, 0.3)
    f.path(g["bob"], *COL["bob"], 1.0)
    f.path(g["tie"], "#c8a165", "#6b4f2a", 0.9)
    if cheeks:
        f.path(g["pins"], "#c8a165", "#6b4f2a", 0.9)


def draw_base(f, g):
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    f.path(g["panel"], "#f1f5f9", "#64748b", 1.0)
    f.path(g["eng"], "#64748b", "none", 0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")


def draw_assembly():
    f = K.Fig(1500, 1020)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 눈금 40에서 놓을 때와 반대쪽 끝이에요. 실선 금은 사이클로이드, 점선 금은 원이에요.", "s", "start", px=True)
    f.at(750, 920, 4.6)
    f.board()
    g = front(T_BIG)
    draw_base(f, g)
    for t in (0.0, -T_BIG):
        q = front(t)
        f.path(q["bob"], "none", "#64748b", 0.9)
        f.path(q["rope"], "#94a3b8", "none", 0)
    draw_mech(f, g)
    x, y = cyc_q(T_BIG)
    pin = K.hole(H_PINR)
    f.label(*cyc_p(1.9), 126, 146, "사이클로이드 뺨", "start", "s")
    f.label(x + 4, y - 4, 126, 44, "추", "start", "s")
    f.label(*(np.add(rope_pts(T_BIG)[-2], rope_pts(T_BIG)[-1]) / 2), 126, 76, "끈", "start", "s")
    f.label(pin[0], pin[1], 126, 106, f"뺨 꼬치({H_PINR}, {H_PINL})", "start", "s")
    f.label(*K.hole(H_TIE), 62, 182, f"끈 감는 꼬치({H_TIE})", "start", "s")
    f.label(-4.0, 166.0, -40, 182, "매단 토막(좁은 홈)", "end", "s")
    f.label(-(RX1 - 40), RY + 3, -126, 164, "열장 레일(뺨 속)", "end", "s")
    f.label(*cyc_q(-2.0), -126, 52, "사이클로이드 금", "end", "s")
    f.label(*arc_q(-55.0), -126, 66, "원 금(점선)", "end", "s")
    f.label(-12.0, OY - L - R_B, -126, 26, "추 바닥 맞춤 금", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1500, 1150)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"panel": (420, 380, 3.2), "cheek-right": (1100, 250, 3.0), "cheek-left": (1100, 560, 3.0), "bob": (1100, 870, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 34, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1070, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      f"더 살 것: 끈 {CORD_CM} cm 1줄. 추는 속을 꽉 채워(채움 100퍼센트) 뽑아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    pan = unary_union([g["panel"], g["block"], g["rails"]])
    right = g["cheeks"].intersection(box(0, 0, 200, 200))
    left = g["cheeks"].intersection(box(-200, 0, 0, 200))
    cord = unary_union([g["rope"], g["bob"]])
    big = front(T_BIG)
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[pan], sk=list(H_PEG)),
        dict(cap=T[2], old=[pan], sk_old=H_PEG, new=[right, left], sk=[H_PINR, H_PINL], arrows=[(104, 118, 90, 118), (-104, 118, -90, 118)]),
        dict(cap=T[3], old=[pan, right, left], sk_old=[*H_PEG, H_PINR, H_PINL], new=[affinity.translate(g["bob"], 45.0, 0.0)], sk=[H_TIE]),
        dict(cap=T[4], old=[pan, right, left], sk_old=[*H_PEG, H_PINR, H_PINL, H_TIE], new=[cord]),
        dict(cap=T[5], old=[pan, right, left, unary_union([big["bob"], big["rope"]])], sk_old=[*H_PEG, H_PINR, H_PINL, H_TIE]),
        dict(cap=T[6], old=[pan, cord], sk_old=[*H_PEG, H_TIE], arrows=[(70, 118, 104, 118), (-70, 118, -104, 118)], text=[(60, 130, "뺨을 옆으로 빼요")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=20, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[pr("cheek-right", S_["오른뺨"]), sk_(SK_PIN, H_PINR, S_["오른뺨 꼬치"]), pr("cheek-left", S_["왼뺨"]), sk_(SK_PIN, H_PINL, S_["왼뺨 꼬치"])]),
        dict(text=T[3], add=[sk_(SK_TIE, H_TIE, S_["감는 꼬치"]), pr("bob", bob_at(0.0))]),
        dict(text=T[4], add=[dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=rope_solid(0.0))]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
