# 383 천 다듬는 기계의 기본 요소 — 출력만으로 만들기 (세운 뒤판, 정면에서 본 그대로)
# 같은 모양 롤러 둘(위, 아래)과 그 사이의 원통. 끈 한 가닥(천의 옆모습)이 위 롤러의 좁은 홈에 겹겹이 감겨 있다가
# 원통의 왼쪽을 감아 아래 롤러의 좁은 홈에 겹겹이 감긴다. 감긴 겹이 늘면 반지름이 커져 두 롤러의 빠르기가 달라진다.
# 원본: src/mm507/models/m383.ts, 설계표 docs/mm507-sheets/383.md. 원본과 다른 것은 GUIDE["simplify"].
# 좌표(mm): x 오른쪽, y 위, z 앞(뒤판 앞면 = 0). 각은 반시계가 +.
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

NO = 383
NAME = "천 다듬는 기계의 기본 요소"
MODEL = "m383"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
# 세 축은 뒤판 구멍이 아니라 A 자 틀(이 번호 전용 받침판)의 기둥에 꽂음. 축 사이 62 mm(구멍판 규칙 4.5의 전용 받침판)
DIST = 62.0
CC = (0.0, 91.5)
CT, CB = (0.0, CC[1] + DIST), (0.0, CC[1] - DIST)
H_PIN = ["J15", "L15", "J13", "L13", "I13", "M13", "H8", "N8", "G3", "O3", "G1", "O1", "H1", "N1", "J1", "L1"]

# ═════════════════ 앞뒤 쌓기 ═════════════════
Z_PL = 4.0                                                  # A 자 틀 판 윗면
Z0 = 9.3                                                    # 롤러와 원통의 뒷면(틀 판과 사이는 매듭 자리)
FL_T, GR_W, WH_T = 3.0, 2.0, 6.0                            # 뒤 턱 두께, 끈 홈 폭, 돌림 바퀴 두께
Z_GR0, Z_GR1 = Z0 + FL_T, Z0 + FL_T + GR_W
Z_ROPE = (Z_GR0 + Z_GR1) / 2
Z_WH1 = Z_GR1 + WH_T                                        # 바퀴 앞면
HEX_TOP = Z0 + 8.6                                          # 육각 심 윗면(고리가 닿는 면)
RING_T = 2.0
Z_RG0 = HEX_TOP + 0.1
CONE_R, CONE_GAP, CONE_D = 8.0, 0.3, 2.9                    # 뒷면 원뿔 홈 반지름, 틈, 틀 기둥이 들어가는 깊이
SUP_Z = Z0 + CONE_D                                         # 꼬치를 받치는 틀 기둥 끝

# ═════════════════ 롤러, 원통 ═════════════════
ROPE_D = 1.5
R_CORE = 12.0                                               # 감는 심 반지름
R_EMPTY, R_FULL = 13.5, 17.25                               # 감긴 끈 묶음의 바깥 반지름
R_RF = 18.0                                                 # 뒤 턱
R_W = 18.5                                                  # 돌림 바퀴
WIN_R0, WIN_R1 = 12.6, 16.2
HEX = 18.0
SLIT_W = 1.8
R_TIP = 30.2                                                # 원통 갈퀴 끝(끈 홈 양옆)
R_FLOOR = 28.45                                             # 끈이 닿는 홈 바닥의 작은 갈퀴 끝
RHO = R_FLOOR + ROPE_D / 2                                  # 원통 위 끈 가운데
BAND = 9.0                                                  # 갈퀴 띠의 높이(원통 뒷면부터). 그 앞은 작은 가운데 원반
R_HUB = 21.0
TAB_DEG = 9.0                                               # 홈 위 턱 돋움 하나의 폭
R_CB = 5.8                                                  # 원통 앞면 고리 홈
LS = math.pi * (R_FULL ** 2 - R_EMPTY ** 2) / ROPE_D        # 옮겨 가는 끈 길이
R_S = R_CORE + ROPE_D / 2                                   # 첫 겹의 끈 가운데

SK_AX, SK_PEG = 20, 10
BOARD_Z0 = -K.BOARD_T
PL_Y0, PL_HW0, PL_HW1, PL_R = 8.2, 54.0, 23.0, 19.0


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def sector(r0, r1, a0, a1):
    n = max(4, int(abs(a1 - a0)) + 2)
    aa = np.linspace(a0, a1, n)
    return Polygon([pol(r1, a) for a in aa] + [pol(r0, a) for a in aa[::-1]])


def cone(z0, z1, r0, r1, c=(0.0, 0.0), n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((c[0], c[1], z0))


# ═════════════════ 끈과 도는 각 ═════════════════
def state(s):
    """끈이 위에서 아래로 s mm 옮겨 간 자세: (위 묶음 반지름, 아래 묶음 반지름, 위 각, 아래 각, 원통 각)"""
    k = ROPE_D / math.pi
    rt = math.sqrt(max(R_FULL ** 2 - k * s, R_CORE ** 2))
    rb = math.sqrt(R_EMPTY ** 2 + k * s)
    th_t = -360.0 * (R_FULL - rt) / ROPE_D
    th_b = -360.0 * (rb - R_EMPTY) / ROPE_D
    th_c = s / RHO / DEG
    return rt, rb, th_t, th_b, th_c


def tangents(s):
    """엇걸이 접선: (위 떠나는 각 a1, 아래 닿는 각 a4, 원통 시작 각 a2, 끝 각 a3)"""
    rt, rb = state(s)[:2]
    a1 = -90.0 + math.acos((rt - ROPE_D / 2 + RHO) / DIST) / DEG
    a3 = -90.0 - math.acos((rb - ROPE_D / 2 + RHO) / DIST) / DEG
    return a1, a3 + 180.0, a1 + 180.0, a3 + 360.0


def wrap_deg(s):
    _, _, a2, a3 = tangents(s)
    return a3 - a2


def path_len(s):
    rt, rb = state(s)[:2]
    L = sum(math.sqrt(DIST ** 2 - (r - ROPE_D / 2 + RHO) ** 2) for r in (rt, rb))
    return L + RHO * wrap_deg(s) * DEG


def psi0():
    """롤러를 놓는 처음 각(끈이 빠지는 틈의 자리). 위, 아래"""
    a1, a4, _, _ = tangents(LS / 2)
    return (a1 + 360.0 * (R_FULL - ROPE_D / 2 - R_S) / ROPE_D, a4 - 360.0 * (R_EMPTY - ROPE_D / 2 - R_S) / ROPE_D)


def rope_pts(s):
    """끈 가운데의 점들: 위 매듭 → 위 홈의 겹 → 곧은 가닥 → 원통 → 곧은 가닥 → 아래 홈의 겹 → 아래 매듭"""
    rt, rb, th_t, th_b, _ = state(s)
    a1, a4, a2, a3 = tangents(s)
    p0 = psi0()

    def spiral(c, start, r_end, sense):
        n = max((r_end - R_S) / ROPE_D, 0.0)
        m = max(int(n * 40), 1)
        return [(*pol(R_S + ROPE_D * n * i / m, start + sense * 360.0 * n * i / m, c), Z_ROPE) for i in range(m + 1)]
    top = spiral(CT, p0[0] + th_t, rt - ROPE_D / 2, -1.0)
    bot = spiral(CB, p0[1] + th_b, rb - ROPE_D / 2, 1.0)
    arc = [(*pol(RHO + 0.02, a, CC), Z_ROPE) for a in np.linspace(a2, a3, 40)]
    knot = lambda c, a: [(*pol(R_S, a, c), Z0 - 1.6), (*pol(R_S, a, c), Z_ROPE)]      # noqa: E731
    return [*knot(CT, p0[0] + th_t), *top,
            (*pol(rt - ROPE_D / 2 + 0.02, a1, CT), Z_ROPE), *arc,
            (*pol(rb - ROPE_D / 2 + 0.02, a4, CB), Z_ROPE), *bot[::-1], *knot(CB, p0[1] + th_b)[::-1]]


def rope_solid(s):
    ball = mf.Manifold.sphere(ROPE_D / 2 - 0.04, 8)
    seg = lambda a, b: mf.Manifold.batch_hull([ball.translate(tuple(float(v) for v in a)), ball.translate(tuple(float(v) for v in b))])      # noqa: E731
    pts = rope_pts(s)
    return mf.Manifold.batch_boolean([seg(a, b) for a, b in zip(pts, pts[1:]) if math.dist(a, b) > 0.01], mf.OpType.Add)


# 두 매듭 사이 끈 길이(감긴 것 전부와 지나는 길)
def cord_len():
    wound = math.pi * ((R_FULL ** 2 - R_CORE ** 2) + (R_EMPTY ** 2 - R_CORE ** 2)) / ROPE_D
    return wound + path_len(0.0)


# ═════════════════ 평면 윤곽 ═════════════════
def plate_outline():
    top = CT[1]
    legs = Polygon([(-PL_HW0, PL_Y0), (PL_HW0, PL_Y0), (PL_HW1, top), (-PL_HW1, top)])
    head = circ(PL_R, CT, 128).intersection(box(-60.0, top, 60.0, 200.0))
    return unary_union([legs, head, Polygon([(-PL_HW1, top - 0.1), (PL_HW1, top - 0.1), (PL_R, top + 0.05), (-PL_R, top + 0.05)])])


def engraving():
    """A 자 다리와 가로대 금. 금끼리, 구멍과, 가장자리에서 2 mm 넘게 떨어뜨림"""
    inner = plate_outline().buffer(-3.2, 16)
    ring = inner.exterior.buffer(0.7, 8)
    bars = [LineString([(-40.0, y), (40.0, y)]).buffer(0.7, 8).intersection(inner.buffer(-2.9, 16)) for y in (60.0, 120.0)]
    keep = unary_union([*(circ(K.FIT_D / 2 + 2.2, K.hole(h)) for h in H_PIN), *(circ(CONE_R + 2.0, c) for c in (CT, CC, CB))])
    g = unary_union([ring, *bars]).difference(keep)
    return unary_union([q for q in getattr(g, "geoms", [g]) if q.area > 6.0])


def wheel_plan(windows=True):
    g = circ(R_W, n=256)
    notch = [circ(0.9, pol(R_W + 0.65, 15.0 + 30.0 * k), 24) for k in range(12)]
    g = g.difference(unary_union(notch))
    if windows:
        g = g.difference(unary_union([sector(WIN_R0, WIN_R1, a0, a1) for a0, a1 in ((105.0, 198.0), (222.0, 318.0), (342.0, 435.0))]))      # 바퀴살 30도, 24도, 24도
    return g.difference(K.hex_shape(0.0, 0.0, HEX + 0.2))


def wheel_marks():
    """바퀴살 하나에 눈금 둘(얇을 때 13.5, 두꺼울 때 16.0), 다른 하나에 점"""
    ticks = [affinity.rotate(box(r - 0.25, -1.4, r + 0.25, 1.4), 90.0, origin=(0, 0)) for r in (13.5, 16.0)]
    return unary_union([*ticks, circ(0.9, pol(14.4, 210.0), 32)])


def flange_plan():
    return circ(R_RF, n=256).difference(box(R_CORE - 0.4, -SLIT_W / 2, R_RF + 2.0, SLIT_W / 2))


def teeth(r_tip, n=60):
    """낮고 둥근 돋움 n개(끝 반지름 r_tip, 돋움 높이 1 mm)"""
    return unary_union([circ(r_tip - 1.0, n=240), *(circ(1.25, pol(r_tip - 1.25, 360.0 / n * k), 32) for k in range(n))])


def tab_angles():
    return [30.0 * k + 15.0 for k in range(12)]


def cyl_plan():
    return teeth(R_TIP)


# ═════════════════ 입체 ═════════════════
def back_cone():
    """뒷면 원뿔 홈(45도라 받침 없이 뽑힘). 뒷면 z 0"""
    return cone(-0.01, CONE_R - K.TURN_D / 2 + 0.06, CONE_R + 0.01, K.TURN_D / 2 - 0.06)      # 구멍 벽과 겹치는 모서리가 안 생기게 조금 더 안으로


@lru_cache(None)
def spool_local():
    """롤러 몸(뒤 턱, 감는 심, 육각 심)이 한 몸. 뒷면 z 0, 틈은 +x"""
    m = K.prism(flange_plan(), 0.0, FL_T)
    core = circ(R_CORE, n=192).difference(box(R_CORE - 1.6, -SLIT_W / 2, R_CORE + 1.0, SLIT_W / 2))
    m += K.prism(core, FL_T - 0.01, FL_T + GR_W)
    m += K.prism(K.hex_shape(0.0, 0.0, HEX), FL_T + GR_W - 0.01, HEX_TOP - Z0)
    return m - cyl(K.TURN_D / 2, -1.0, 40.0, n=64) - back_cone()


@lru_cache(None)
def wheel_local():
    m = K.prism(wheel_plan(), 0.0, WH_T)
    return m - K.prism(wheel_marks(), WH_T - 0.8, WH_T + 1.0)


@lru_cache(None)
def roller_local():
    return spool_local() + wheel_local().translate((0, 0, FL_T + GR_W))


@lru_cache(None)
def cyl_local():
    """원통(갈퀴 띠, 끈 홈, 앞 가운데 원반). 뒷면 z 0"""
    H = Z_WH1 - Z0
    m = K.prism(cyl_plan(), 0.0, BAND) + K.prism(circ(R_HUB, n=128), BAND - 0.01, H)
    z0, z1 = Z_GR0 - Z0, Z_GR1 - Z0                          # 끈 홈: 아래 턱은 온 둘레, 위 턱은 돋움 12개만(정면에서 끈이 보이게)
    m -= mf.Manifold.cylinder(H, R_TIP + 3.0, R_TIP + 3.0, 240).translate((0, 0, z0)) - K.prism(teeth(R_FLOOR), z0 - 0.1, H + 2.0)
    rf = R_FLOOR - 1.0
    rise = R_TIP - rf
    for a in tab_angles():
        low = K.prism(sector(rf - 1.5, rf, a - TAB_DEG / 2, a + TAB_DEG / 2), z1, z1 + 0.01)
        high = K.prism(sector(rf - 1.5, R_TIP, a - TAB_DEG / 2, a + TAB_DEG / 2), z1 + rise, BAND)
        m += mf.Manifold.batch_hull([low, high])
    m -= cyl(K.TURN_D / 2, -1.0, 40.0, n=64) + back_cone()
    m -= cyl(R_CB, HEX_TOP - Z0, H + 1.0, n=64)
    m -= K.prism(deco_plan(), H - 1.2, H + 1.0)
    return m


def deco_plan():
    """앞 원반의 새긴 바퀴살 무늬와 도는 것을 보는 점 하나"""
    return unary_union([*(sector(9.5, 17.5, a + 16.0, a + 74.0) for a in (0.0, 90.0, 180.0, 270.0)), circ(1.4, pol(13.0, 90.0), 32)])


def at(m, c, a, z=Z0):
    return m.rotate((0, 0, a)).translate((c[0], c[1], z))


@lru_cache(None)
def frame_solid():
    m = K.prism(plate_outline(), 0.0, Z_PL) - K.prism(engraving(), Z_PL - 0.8, Z_PL + 1.0)
    rb = CONE_R - CONE_GAP
    for c in (CT, CC, CB):
        m += cyl(rb, Z_PL - 0.9, Z0, c) + cone(Z0 - 0.01, SUP_Z, rb, rb - CONE_D, c)
        m -= cyl(K.FIT_D / 2, -1.0, 30.0, c, 64)
    for h in H_PIN:
        m -= cyl(K.FIT_D / 2, -1.0, Z_PL + 1.0, K.hole(h), 64)
    return m


def ring_at(c):
    return ST.ring(RING_T).translate((c[0], c[1], Z_RG0))


@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def base_solid():
    return K.prism(box(-120.0, -2.0, 120.0, K.BASE_TOP), -K.BOARD_T, 40.0) - board_solid()


AXES = {"위": CT, "원통": CC, "아래": CB}


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "A 자 틀": frame_solid()}
    for n, c in AXES.items():
        d[f"{n} 축 꼬치"] = sk(c, 0.0, SK_AX)
        d[f"{n} 고리"] = ring_at(c)
    for h in H_PIN:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), BOARD_Z0, BOARD_Z0 + SK_PEG)
    return d


def movers(s):
    th_t, th_b, th_c = state(s)[2:]
    p0 = psi0()
    return {"위 롤러": at(spool_local(), CT, p0[0] + th_t), "위 바퀴": at(wheel_local(), CT, p0[0] + th_t, Z_GR1),
            "아래 롤러": at(spool_local(), CB, p0[1] + th_b), "아래 바퀴": at(wheel_local(), CB, p0[1] + th_b, Z_GR1),
            "원통": at(cyl_local(), CC, th_c)}


ASM = LS * 0.25


# ═════════════════ 끼임 ═════════════════
# 정면 평면 셈. 돌림 바퀴 둘과 원통의 윤곽(홈, 갈퀴, 턱)을 실제로 돌리며, 뒤판, 바닥판, 틀, 꼬치, 고리를 모두 넣음.
# 롤러의 뒤 턱(반지름 18.5)은 바퀴 윤곽(19) 안이라 따로 넣지 않음. 끈은 휘어서 굳은 몸으로 셈하지 않고 당김으로 따로 봄.
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(-120.0, -10.0, 120.0, K.BASE_TOP)), 40.0),
         "A 자 틀": ("fix", fat(plate_outline()), Z_PL)}
    for n, c in AXES.items():
        d[f"{n} 고리와 꼬치"] = ("fix", fat(circ(K.RING_OD / 2, c, 64)), Z_RG0 + RING_T)
    wp = wheel_plan()
    d["위 바퀴"] = ("T", fat(wp), Z_WH1)
    d["아래 바퀴"] = ("B", fat(wp), Z_WH1)
    d["원통"] = ("C", fat(cyl_plan().difference(circ(R_CB, n=64))), Z_WH1)
    return d


def _fn(s, e):
    th_t, th_b, th_c = state(s)[2:]
    p0 = psi0()
    return {"T": (p0[0] + th_t, CT), "B": (p0[1] + th_b, CB), "C": (th_c, CC)}


def pinch_paths():
    same = "둥근 몸이 제 축에서 도는 것뿐이고 도는 각은 끈 길이로 정해져 윤곽이 통통해져도 자세가 같음"
    return [X.Path("위 바퀴, 아래 바퀴, 원통 가운데 아무것이나 손으로 돌림(감고 되감기)", _fn, 0.0, LS, "swing",
                   hand=(("T", (R_W, 0.0)), ("B", (R_W, 0.0)), ("C", (R_TIP, 0.0))), same=same)]


def plays():
    p = (K.TURN_D - K.SKEWER_D) / 2
    v = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    return {"T": v, "B": v, "C": v}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


def rope_force():
    """손 10 N 으로 낼 수 있는 끈 당김의 윗값(가는 끈 1 mm, 거의 빈 심, 축 마찰 0)"""
    r = R_CORE + 0.5
    return {"돌림 바퀴": 10.0 * R_W / r, "원통 갈퀴": 10.0 * R_TIP / (R_FLOOR + 0.5), "끈을 직접 당김": 10.0}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="383-frame.stl", label="A 자 틀(축 받침 기둥 셋이 한 몸)", count=1, make=lambda: flat_make(frame_solid()),
         pose="넓은 판을 바닥에 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 25퍼센트, 갈색"),
    dict(file="383-roller.stl", label="롤러 몸(뒤 턱, 감는 심, 육각 심)", count=2, make=lambda: flat_make(spool_local()),
         pose="뒤 턱을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트, 짙은 색"),
    dict(file="383-wheel.stl", label="돌림 바퀴(끈 겹이 보이는 창)", count=2, make=lambda: flat_make(wheel_local()),
         pose="새긴 눈금이 위로 오게 눕혀 뽑아요. 벽 4겹, 채움 40퍼센트, 밝은 색"),
    dict(file="383-cylinder.stl", label="가운데 원통(갈퀴와 턱이 한 몸)", count=1, make=lambda: flat_make(cyl_local()),
         pose="뒷면(원뿔 홈 쪽)을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 밝은 나무색"),
]
SKEWERS = [
    dict(len=SK_AX, count=3, use="롤러 둘과 원통의 축(A 자 틀 기둥에)", at=[]),
    dict(len=SK_PEG, count=len(H_PIN), use="A 자 틀을 뒤판에", at=list(H_PIN)),
]
RINGS = {2: 3}
CORD_CUT = int(math.ceil((cord_len() + 90.0) / 50.0) * 5)      # cm
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CUT} cm 1줄")]
CUT_TXT = f"{SK_AX} mm 3개, {SK_PEG} mm {len(H_PIN)}개"


# ═════════════════ 학생 글 ═════════════════
def guide():
    L = cord_len() / 10
    turns = (R_FULL - R_EMPTY) / ROPE_D
    return dict(
        principle="천을 다듬는 기계는 한 롤러에 감긴 천을 풀어 다른 롤러에 감아요. 그 사이의 원통에는 갈퀴가 있어 지나가는 천의 면이 닿아요. "
                  "여기서는 끈 한 가닥이 천을 옆에서 본 모습이에요. 끈은 좁은 홈 속에 겹겹이 감겨서, 감는 롤러의 묶음은 두꺼워지고 풀리는 롤러의 묶음은 얇아져요. "
                  "두꺼운 묶음은 한 바퀴에 끈을 더 많이 감아요. 그래서 끈이 같은 빠르기로 가도 두 롤러가 도는 빠르기는 서로 다르고 계속 바뀌어요.",
        steps=[
            f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 멈춤 고리(2 mm) 3개를 뽑고, 끈 {CORD_CUT} cm 를 준비해요.",
            f"A 자 틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PIN)}개를 {', '.join(H_PIN)} 구멍에 끝까지 꽂아요.",
            f"{SK_AX} mm 꼬치 3개를 틀의 세 기둥 구멍에 뒤판에 닿을 때까지 곧게 꽂아요.",
            "원통을 가운데 꼬치에 끼워요(원뿔 홈이 뒤쪽). 고리 1개를 앞의 둥근 홈에 넣되 원통이 잘 돌게 살짝 틈을 둬요.",
            f"끈의 한 끝에 큰 매듭을 지어요. 롤러 몸 뒤 턱의 좁은 틈에 끈을 끼워 매듭은 턱 뒤에 걸리고 끈은 홈 쪽으로 나오게 해요. 다른 끝도 둘째 롤러 몸에 똑같이 해요. 두 매듭 사이는 {L:.0f} cm 예요. 매듭이 빠지지 않는지 당겨 본 뒤 돌림 바퀴를 육각 심에 눌러 끼워요.",
            "바퀴 쪽에서 보며, 위 롤러가 될 것의 홈에 끈을 시계 방향으로 둘러 한 겹씩 겹쳐 감아요(두 바퀴 반쯤). 아래 롤러가 될 것에는 감지 않고 틈에서 나온 끈을 그대로 둬요.",
            "위 롤러를 위 꼬치에 끼우고, 끈을 롤러의 오른쪽 아래에서 빼 원통의 왼쪽을 감아 아래 롤러의 오른쪽 위로 보낸 뒤 아래 롤러를 아래 꼬치에 끼워요.",
            "두 롤러 앞에 고리를 하나씩 밀어 넣어요. 돌릴 때 조금 뻑뻑할 만큼만 눌러 끈이 늘 팽팽하게 해요.",
            "아래 바퀴의 둘레를 잡고 시계 방향으로 천천히 돌려요. 되감을 때는 위 바퀴를 시계 반대 방향으로 돌려요. 끈이 다 풀리면 더 돌리지 않아요.",
        ],
        ask=["끈이 아래 롤러로 많이 옮겨 갈수록 아래 바퀴는 위 바퀴보다 빨리 돌까요, 느리게 돌까요?",
             "아래 바퀴를 한 바퀴 돌리면 감긴 끈 묶음은 얼마나 두꺼워질까요? 바깥 눈금 가까이까지 차려면 몇 바퀴를 돌려야 할까요?",
             "원통은 손대지 않아도 왜 돌까요? 천 다듬는 실제 기계처럼 원통을 천보다 빨리 돌리면 무엇이 달라질까요?"],
        simplify=[
            "천 대신 지름 1.5 mm 끈 한 가닥을 써요. 끈 한 가닥은 천을 옆에서 본 모습이에요. 실제 천은 롤러 길이만큼 넓어요.",
            f"감는 롤러의 묶음 반지름은 {R_EMPTY:g} mm 에서 {R_FULL:g} mm 까지 바뀌어요(약 {turns:.1f}겹). 옮겨 가는 끈은 약 {LS / 10:.0f} cm 예요.",
            "세 축은 뒤판 구멍 대신 A 자 틀의 기둥에 꽂아요(손가락이 끼지 않는 간격을 만들려고요).",
            f"롤러와 원통의 간격이 원래 그림보다 넓어, 끈이 원통을 감는 각은 약 {wrap_deg(LS / 2):.0f}도예요(원래 화면은 약 116도).",
            "원통을 따로 돌리는 장치는 원래 그림에 없어 끈에 끌려 돌게 했어요. 그래서 원통의 갈퀴 끝과 끈은 같은 빠르기예요. 실제 모직 다듬는 기계는 원통을 더 빨리 돌려 긁어요.",
            "원래의 앞쪽 A 자 틀은 빼고 뒤쪽 틀만 두었어요. 틀의 다리와 가로대는 새긴 금으로 나타냈어요.",
            "갈퀴는 손이 다치지 않게 낮고 둥근 돋움으로 만들었어요. 끈이 벗어나지 않게 갈퀴 띠에 얕은 홈을 두었고, 홈 바닥에도 작은 돋움이 있어요. 홈의 앞쪽 턱은 끈이 보이게 작은 돋움 12개만 두었어요.",
            "원래 화면은 한쪽으로 다 감으면 저절로 되감지만, 여기서는 위 바퀴를 손으로 돌려 되감아요.",
        ],
        note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 끈은 지름 1.5 mm 안팎이어야 해요. 굵은 끈은 홈에 안 들어가고 가는 끈은 홈 속에서 겹이 어긋날 수 있어요. "
             "고리가 너무 헐거우면 끈이 늘어져 원통에서 벗어날 수 있어요. 끈이 감겨 드는 곳에는 손가락을 대지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
    )


class _Lazy(dict):
    def __init__(self):
        super().__init__()
        self._done = False

    def _fill(self):
        if not self._done:
            self._done = True
            self.update(guide())

    def __getitem__(self, k):
        self._fill()
        return super().__getitem__(k)

    def get(self, k, d=None):
        self._fill()
        return super().get(k, d)


GUIDE = _Lazy()


# ═════════════════ 부러짐, 꼬치 ═════════════════
def stress_rows():
    F = X.HOLD
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    zw = Z_GR1 + WH_T / 2
    zcy = (Z0 + Z_WH1) / 2
    rb = CONE_R - CONE_GAP
    M = F * (zw - Z_PL)
    ov = R_RF - R_CORE
    out = [("축 꼬치(바퀴 둘레를 50 뉴턴으로 누름, 틀 기둥 끝에서 바퀴 가운데까지)", F * (zw - SUP_Z) / zsk, X.LIM_SK),
           ("축 꼬치(원통을 50 뉴턴으로 누름)", F * max(zcy - SUP_Z, 0.5) / zsk, X.LIM_SK),
           ("틀 기둥 뿌리(같은 힘이 모두 기둥에)", X.post_stress(M, rb, K.FIT_D / 2), X.LIM_X),
           ("틀 기둥 밑 판(같은 힘, 뒤판이 받치는 것은 빼고 셈)", X.beta_post(M, rb, Z_PL), X.LIM_P),
           (f"롤러 뒤 턱 가장자리(앞뒤로 50 뉴턴: 손끝 10 mm 에 내민 길이를 더한 너비가 받음, 두께 {FL_T:g})", 6 * (F * ov / (10.0 + ov)) / FL_T ** 2, X.LIM_P),
           ("돌림 바퀴살(둘레를 앞뒤로 50 뉴턴, 살 하나)", F * (R_W - HEX / 2) / (14.4 * math.radians(24.0) * WH_T ** 2 / 6), X.LIM_P)]
    out.append(("원통 갈퀴 돋움 하나(옆으로 50 뉴턴, 뒤쪽 띠 3 mm)", F * 0.5 / (FL_T * 2.5 ** 2 / 6), X.LIM_P))
    rf = R_FLOOR - 1.0
    arm, w, t = R_TIP - rf, rf * math.radians(TAB_DEG), BAND - (Z_GR1 - Z0)      # 홈 앞 턱 돋움: 뿌리 폭 w, 뿌리 두께 t, 내민 길이 arm
    out.append(("원통 홈 앞 턱 돋움 하나(끝을 앞뒤로 50 뉴턴, 옆 돋움과 나눠 받지 않음)", F * arm / (w * t ** 2 / 6), X.LIM_P))
    out.append(("원통 홈 앞 턱 돋움 하나(끝을 옆으로 50 뉴턴)", F * arm / (t * w ** 2 / 6), X.LIM_P))
    return out


def anchor_rows():
    top = CT[1] + PL_R
    pts = {"바퀴": [(*pol(R_W, a, c), Z_WH1) for c in (CT, CB) for a in (0, 90, 180, 270)],
           "원통": [(*pol(R_TIP, a, CC), Z0 + BAND) for a in (0, 90, 180, 270)],
           "틀 가장자리": [(0.0, top, Z_PL), (-PL_HW1, CT[1], Z_PL), (PL_HW1, CT[1], Z_PL), (-PL_HW0, PL_Y0, Z_PL), (PL_HW0, PL_Y0, Z_PL), (0.0, PL_Y0, Z_PL)]}
    return X.anchor_pull(plate_outline(), [K.hole(h) for h in H_PIN], pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def cord_(s):
        p = np.array(rope_pts(s))
        a1, a4, a2, a3 = tangents(s)
        rt, rb = state(s)[:2]
        out = [np.array((*pol(RHO, a, CC), Z_ROPE + ROPE_D / 2)) for a in np.linspace(a2, a3, 9)]
        for c0, r0, a0, c1, a in ((CT, rt - ROPE_D / 2, a1, CC, a2), (CB, rb - ROPE_D / 2, a4, CC, a3)):
            q0, q1 = np.array(pol(r0, a0, c0)), np.array(pol(RHO, a, c1))
            out += [np.array((*(q0 + (q1 - q0) * f), Z_ROPE + ROPE_D / 2)) for f in (0.2, 0.4, 0.6, 0.8)]
        assert len(p)
        return out

    def wound_(s):
        rt, rb, th_t, th_b, _ = state(s)
        return [np.array((*pol(r, a, c), Z_ROPE + ROPE_D / 2)) for c, R in ((CT, rt), (CB, rb)) for r in np.arange(13.0, min(R, WIN_R1), 0.6) for a in range(0, 360, 20)]

    def teeth_(s):
        th = state(s)[4]
        return [np.array((*pol(R_TIP - 0.6, 6.0 * k + th, CC), Z0 + BAND + 0.05)) for k in range(60)]

    def solids(s):
        return [*(m for n, m in statics().items() if n != "뒤판"), *movers(s).values()]
    eye = X.model_eye((1.3, 1.85, 6.3), (0.0, 1.70, 0.25), (0.0, CC[1], Z_ROPE), 50.0)
    return X.seen({"끈이 가는 길": cord_, "롤러에 겹겹이 감긴 끈": wound_, "원통의 갈퀴": teeth_}, solids, [LS * f for f in (0.0, 0.25, 0.5, 0.75, 1.0)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = list(H_PIN)
    po = plate_outline()
    b = po.bounds
    rows.add("자리: 틀 꼬치가 뒤판 구멍에, 틀 구멍 둘레 살 2 mm 이상, 틀과 바퀴가 바닥판 윗면 위와 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and len(set(holes)) == len(holes) and all(po.contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in holes)
             and b[1] >= K.BASE_TOP and b[3] <= K.BOARD_Y[1] and CB[1] - R_W > K.BASE_TOP + 2.0 and CT[1] + R_W <= K.BOARD_Y[1],
             f"축은 틀의 기둥(가운데 세로줄, 높이 {CB[1]:g}, {CC[1]:g}, {CT[1]:g} mm, 축 사이 {DIST:g}), 틀 꼬치 {', '.join(H_PIN)}. 틀 세로 {b[1]:.1f}에서 {b[3]:.0f} mm, 아래 바퀴와 바닥판 사이 {CB[1] - R_W - K.BASE_TOP:.1f} mm, 바퀴와 원통 사이 {DIST - R_W - R_TIP:.1f} mm")
    w = [wrap_deg(float(s)) for s in np.linspace(0.0, LS, 41)]
    a1, a4, a2, a3 = tangents(0.0)
    fl = [path_len(float(s)) for s in np.linspace(0.0, LS, 81)]
    rows.add("요점 1: 끈이 위 롤러 오른쪽 아래에서 나와 원통 왼쪽을 감고 아래 롤러 오른쪽 위로 들어감",
             -90 < a1 < 0 and 0 < a4 < 90 and 90 < a2 < 180 and 180 < a3 < 270 and min(w) > 90.0,
             f"위 떠나는 각 {a1:.0f}도, 원통 {a2:.0f}도에서 {a3:.0f}도(감는 각 {min(w):.0f}에서 {max(w):.0f}도), 아래 닿는 각 {a4:.0f}도. 지나는 길이 {min(fl):.1f}에서 {max(fl):.1f} mm(변화는 멈춘 쪽 롤러가 따라 돌아 메움)")
    q0, q1 = state(0.0), state(LS)
    rows.add("요점 2: 풀리는 묶음은 얇아지고 감는 묶음은 두꺼워져 빠르기 비가 1 아래에서 1 위로 바뀌고, 원통은 반대 방향으로 끈에 끌려 돎",
             q1[0] < q0[0] - 3.0 and q1[1] > q0[1] + 3.0 and q0[1] / q0[0] < 0.85 and q1[1] / q1[0] > 1.2 and q1[2] < q0[2] and q1[3] < q0[3] and q1[4] > q0[4],
             f"묶음 반지름 위 {q0[0]:.2f}에서 {q1[0]:.2f}, 아래 {q0[1]:.2f}에서 {q1[1]:.2f} mm. 위 빠르기를 아래 빠르기로 나눈 값 {q0[1] / q0[0]:.3f}에서 {q1[1] / q1[0]:.3f}. 끈 {LS:.0f} mm 에 위 {-q1[2] / 360:.2f}바퀴, 아래 {-q1[3] / 360:.2f}바퀴, 원통 {q1[4] / 360:.2f}바퀴")
    rows.add("끈이 홈 밖, 턱 밖으로 안 벗어남: 홈 폭이 끈 지름보다 넓고 두 지름보다 좁음, 감긴 묶음이 뒤 턱 안, 원통 홈의 턱(갈퀴 끝)이 끈 가운데보다 1 mm 바깥",
             ROPE_D < GR_W < 2 * ROPE_D and R_FULL <= R_RF - 0.75 and R_TIP >= RHO + 1.0 - 1e-9,
             f"끈 {ROPE_D}, 홈 {GR_W:g} mm, 가장 두꺼운 묶음 {R_FULL:g} 에 뒤 턱 {R_RF:g}, 바퀴 {R_W:g}. 원통 끈 가운데 {RHO:g}, 홈 양옆 갈퀴 끝 {R_TIP:g}(홈 깊이 {R_TIP - R_FLOOR:.2f})")
    fr = rope_force()
    Fm = max(fr.values())
    rows.add(f"끈이 롤러와 원통에 감겨 드는 자리: 손 10 뉴턴일 때 손가락 힘 윗값(끈 당김의 두 배)이 {X.PINCH_LIM:.1f} 뉴턴 아래(끈은 휘어서 굳은 몸으로 셈하지 않음)", 2 * Fm <= X.PINCH_LIM,
             ", ".join(f"{k} 끈 당김 {v:.1f}" for k, v in fr.items()) + f" 뉴턴(가는 끈 1 mm, 거의 빈 심, 축 마찰 0). 두 배 {2 * Fm:.1f} 뉴턴. 두 손으로 두 바퀴를 맞잡아 당겨도 한쪽 손 힘의 지렛대 몫을 넘지 않음")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, A 자 틀, 고리와 꼬치, 돌림 바퀴 둘, 원통(손은 바퀴 둘레와 원통 갈퀴 끝)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 앞으로 세게 당기면 고리가 꼬치에서 빠져 부품이 벗겨짐(부러지기 전에 빠지는 마찰 끼움)")
    rows.pegs(anchor_rows(), len(H_PIN))
    poses = [float(v) for v in np.linspace(0.0, LS, 61)]
    v, who, n = X.overlap(S0, movers, poses, skip=[(f"{k} 바퀴", f"{k} 롤러") for k in ("위", "아래")])
    press = max(X.hit(movers(0.0)[f"{k} 바퀴"], movers(0.0)[f"{k} 롤러"]) for k in ("위", "아래"))
    v2, who2 = 0.0, ""
    for s in (0.0, LS * 0.25, LS * 0.5, LS * 0.75, LS):
        rp = rope_solid(s)
        for nm, o in [*S0.items(), *movers(s).items()]:
            vv = X.hit(rp, o)
            if vv > v2:
                v2, who2 = vv, f"{nm}(옮긴 끈 {s:.0f})"
    rows.add("실제 입체끼리 겹침 0(감기 61자세, 끈 다섯 자세. 바퀴와 롤러 육각 짝은 따로)", v <= X.TOL_V and v2 <= 6.0 and press <= X.TOL_V,
             f"{n}자세, 부품 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 바퀴와 육각 {press:.4f}, 끈과 부품 {v2:.2f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm(끈이 심과 틈에 닿는 자리)")
    z = (0, 0, 1)
    m = movers(ASM)
    order = [("A 자 틀", S0["A 자 틀"], z, 30.0), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 30.0) for h in H_PIN),
             *((f"{k} 축 꼬치", S0[f"{k} 축 꼬치"], z, 30.0) for k in AXES),
             ("원통", m["원통"], z, 30.0), ("원통 고리", S0["원통 고리"], z, 20.0),
             ("위 롤러", m["위 롤러"] + m["위 바퀴"], z, 30.0), ("아래 롤러", m["아래 롤러"] + m["아래 바퀴"], z, 30.0),
             ("위 고리", S0["위 고리"], z, 20.0), ("아래 고리", S0["아래 고리"], z, 20.0)]
    od = X.assembly([S0["뒤판"]], order)
    bad_ = max(od, key=lambda q_: q_[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {f"{k} 앞": X.first_stop(m["원통"] if k == "원통" else m[f"{k} 롤러"], [S0[f"{k} 고리"]], (0, 0, 1)) for k in AXES}
    rows.add("안 빠짐: 고리가 원통과 두 롤러의 앞을 막음", all(t < 2.0 and q > 0.02 for t, q in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, q) in stop.items()) + ". 고리와 꼬치의 빠짐은 마찰로 버팀")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and BOARD_Z0 + SK_PEG <= Z_PL + 1e-6 and Z_RG0 + 1.5 <= SK_AX <= Z_WH1)
    rows.add("꼬치 길이 5 mm 단위, 축 꼬치 끝이 고리에 1.5 mm 넘게 물리고 바퀴 앞면 안, 틀 꼬치는 판 밖으로 안 나옴", ok_len,
             f"{CUT_TXT}. 축 꼬치 끝 {SK_AX}, 고리 {Z_RG0:.1f}에서 {Z_RG0 + RING_T:.1f}, 바퀴 앞면 {Z_WH1:.1f}, 틀 꼬치 끝 {BOARD_Z0 + SK_PEG}")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b_[0] + b_[1] for b_ in BUY]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes) and cord_len() / 10 + 9 <= CORD_CUT
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok,
             f"맞음. 두 매듭 사이 {cord_len() / 10:.1f} cm, 준비 {CORD_CUT} cm" if ok else f"틀림 {wrong} {used} {want} {named} {cord_len():.0f}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(frame=("#c9a27a", "#6b4a2a"), wheel=("#e2e8f0", "#475569"), flange=("#8a5a33", "#4a2f18"), cyl=("#e6c68a", "#8a6a30"),
           teeth=("#8a7440", "#4a3d18"), ring=("#94a3b8", "#334155"))
ROPE_COL, ROPE_LINE = "#3d8fe0", "#1d4f8a"


def top(s):
    """정면에서 본 모양(세계 좌표)"""
    th_t, th_b, th_c = state(s)[2:]
    p0 = psi0()
    mv = lambda g, a, c: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)       # noqa: E731
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in H_PIN])
    pts = [(p[0], p[1]) for p in rope_pts(s)]
    return dict(frame=plate_outline().difference(holes), eng=engraving().difference(holes),
                back=unary_union([circ(R_RF, CT), circ(R_RF, CB)]),
                wt=mv(wheel_plan(), p0[0] + th_t, CT), wb=mv(wheel_plan(), p0[1] + th_b, CB),
                mt=mv(wheel_marks(), p0[0] + th_t, CT), mb=mv(wheel_marks(), p0[1] + th_b, CB),
                cyl=mv(cyl_plan().difference(circ(R_CB)), th_c, CC), floor=mv(teeth(R_FLOOR), th_c, CC),
                tabs=mv(unary_union([sector(R_FLOOR - 1.5, R_TIP, a - TAB_DEG / 2, a + TAB_DEG / 2) for a in tab_angles()]), th_c, CC),
                deco=mv(deco_plan(), th_c, CC), hub=circ(R_HUB, CC).difference(circ(R_CB, CC)),
                rope=LineString(pts).buffer(ROPE_D / 2, 4),
                rings=unary_union([circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c)) for c in (CT, CC, CB)]),
                ends=unary_union([circ(K.SKEWER_D / 2, c) for c in (CT, CC, CB)]))


def draw_roller(f, g, k):
    back = circ(R_RF, CT if k == "t" else CB)
    f.path(back, *COL["flange"], 0.8)
    f.path(g["rope"].intersection(back), ROPE_COL, ROPE_LINE, 0.4)
    f.path(g["w" + k], *COL["wheel"], 1.1, 1.0)
    f.path(g["m" + k], "#1f2937", "#1f2937", 0.3)


def draw_top(f, g):
    f.path(g["frame"], *COL["frame"], 1.0, 0.9)
    f.path(g["eng"], "#6b4a2a", "#6b4a2a", 0.2, 0.8)
    f.path(g["cyl"], *COL["cyl"], 1.2)
    free = g["rope"].difference(unary_union([circ(R_RF, CT), circ(R_RF, CB)]))
    f.path(g["floor"], *COL["cyl"], 0.7)
    f.path(g["hub"], *COL["cyl"], 0.9)
    f.path(g["deco"], "#c9a868", "#8a6a30", 0.7)
    f.path(free, ROPE_COL, ROPE_LINE, 0.5)
    f.path(g["tabs"], *COL["teeth"], 0.6)
    draw_roller(f, g, "t")
    draw_roller(f, g, "b")
    f.path(g["rings"], *COL["ring"], 0.8)
    f.path(g["ends"], "#d9b47a", "#6b4f2a", 0.8)


def draw_assembly():
    f = K.Fig(1700, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 정면에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "아래 바퀴를 시계 방향으로 돌리면 끈(천)이 위 롤러에서 풀려 원통의 왼쪽을 감고 아래 롤러에 감겨요. 원통은 시계 반대 방향으로 따라 돌아요.", "s", "start", px=True)
    S = 4.6
    f.at(850, 900, S)
    f.board()
    f.path(box(-120.0, 0.0, 120.0, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.0)
    g = top(ASM)
    draw_top(f, g)
    f.arc_arrow(CT[0], CT[1], 24.0, 150, 60)
    f.arc_arrow(CB[0], CB[1], 24.0, -40, -130)
    f.arc_arrow(CC[0], CC[1], 34.0, -20, 30)
    hidden = [h for h in H_PIN if min(math.dist(K.hole(h), c) for c in (CT, CB)) < R_W + 2.0]
    for h in H_PIN:
        if h not in hidden:
            f.text(*K.hole(h), h, "hn")
    f.text(20, 74, f"틀 꼬치 {', '.join(hidden)} 은 롤러 뒤에 가려져요(만드는 순서 그림 2번을 보세요).", "s", "start", px=True)
    rt, rb = state(ASM)[:2]
    a1, _, a2, a3 = tangents(ASM)
    f.label(CT[0] + 16, CT[1] + 6, 130, 165, "풀리는 롤러(위)", "start", "s")
    f.label(CB[0] + 16, CB[1] - 6, 130, 22, "감는 롤러(아래)", "start", "s")
    f.label(CC[0] + 17, CC[1], 130, 92, "가운데 원통", "start", "s")
    f.label(*pol(29.5, 30.0, CC), 130, 122, "솔·갈퀴(낮은 돋움)", "start", "s")
    f.label(*pol(RHO, (a2 + a3) / 2, CC), -130, 100, "다듬는 천(끈)", "end", "s")
    f.label(-34.0, 55.0, -130, 60, "A 자 틀", "end", "s")
    f.label(CT[0] - 17, CT[1], -130, 160, "돌림 바퀴(둘레를 잡아요)", "end", "s")
    f.label(CB[0] - 14, CB[1] + 5, -130, 22, "창으로 감긴 겹을 봐요", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at_ = dict(frame=(300, 460, 4.0), roller=(750, 250, 6.0), wheel=(1200, 250, 6.0), cylinder=(950, 620, 6.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at_[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 920, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리(2 mm) 3개(공용 부품).", f"더 살 것: 끈 {CORD_CUT} cm 1줄."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = top(ASM)
    fr = [g["frame"].difference(g["eng"])]
    ends = [g["ends"]]
    cylg = [g["cyl"]]
    rt = [g["wt"].difference(g["rings"])]
    rb = [g["wb"].difference(g["rings"])]
    rings = [g["rings"]]
    spare = lambda x: affinity.translate(wheel_plan(), x, 60.0)                  # noqa: E731
    loose = [affinity.translate(flange_plan(), -75.0, 110.0), affinity.translate(flange_plan(), 75.0, 110.0)]
    rcyl = affinity.translate(circ(K.RING_OD / 2).difference(circ(K.SKEWER_D / 2)), *CC)
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=fr, sk=H_PIN),
        dict(cap=T[2], old=fr, sk_old=H_PIN, new=ends),
        dict(cap=T[3], old=[*fr, *ends], sk_old=H_PIN, new=[*cylg, rcyl]),
        dict(cap=T[4], old=[*fr, *cylg], new=[*loose, spare(-75.0), spare(75.0)], arrows=[(-75.0, 90.0, -75.0, 82.0), (75.0, 90.0, 75.0, 82.0)]),
        dict(cap=T[5], old=[*fr, *cylg], new=[affinity.translate(g["wt"], -75.0, -40.0)], spin=[(-75.0, 100.0, 27.0, 20, 140)]),
        dict(cap=T[6], old=[*fr, *cylg, rcyl], new=[*rt, *rb, g["rope"]]),
        dict(cap=T[7], old=[*fr, *cylg, *rt, *rb, g["rope"]], new=rings),
        dict(cap=T[8], old=[*fr, *cylg, *rt, *rb, g["rope"], *rings], spin=[(CB[0], CB[1], 25.0, -40, -140)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                            # noqa: E731
    return dict(turn=0, view=dict(az=-22, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["A 자 틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PIN)]),
        dict(text=T[2], add=[sk_(SK_AX, "", S_[f"{k} 축 꼬치"]) for k in AXES]),
        dict(text=T[3], add=[pr("cylinder", m["원통"]), rg(S_["원통 고리"])]),
        dict(text=T[4], add=[]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("roller", m["위 롤러"]), pr("wheel", m["위 바퀴"]), pr("roller", m["아래 롤러"]), pr("wheel", m["아래 바퀴"]),
                             dict(kind="buy", label=f"끈 {CORD_CUT} cm", solid=rope_solid(ASM))]),
        dict(text=T[7], add=[rg(S_["위 고리"]), rg(S_["아래 고리"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
