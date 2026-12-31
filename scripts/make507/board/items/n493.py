# 493 루이스(돌 들어 올리는 쐐기) — 출력만으로 만들기
# 책 그대로: 곧은 구멍에 아래가 넓은 가운데 쐐기 핀과, 위가 두껍고 아래가 얇은 채움 조각 둘. 쐐기 핀을 끌어 올리면 조각이 옆으로 벌어져
# 구멍 벽을 물고, 그다음부터 돌이 따라 올라와요. 원본(src/mm507/models/m493.ts, 설계표 493)과 다른 것은 하나:
# 같은 PLA 끼리는 매끈한 면의 마찰만으로 못 들어서(벽 마찰이 빗면 기울기 + 빗면 마찰보다 커야 함) 구멍 벽과 조각 바깥 면에만 낮은 가로 줄눈을 냄.
# 벌어졌을 때만 줄눈이 맞물리고, 쐐기 면은 매끈해요.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. s = 손잡이를 당겨 내린 거리(= 쐐기 핀이 올라간 거리).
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
X.HAND_N = CP.HAND

NO = 493
NAME = "루이스(돌 들어 올리는 쐐기)"
MODEL = "m493"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 돌과 조각(구멍 바닥 가운데가 원점) ═════════════════
XS, YF = -40.0, 16.0                                   # 돌 가운데 x, 구멍 바닥 y(돌이 바닥판에 놓였을 때)
HALF_W, FLOOR_T, DEPTH = 32.0, 8.0, 36.0               # 돌 반 폭, 구멍 바닥 살, 구멍 깊이
HR = 18.0                                              # 구멍 벽(줄눈 골) 반 폭. 곧은 벽
TH = 1.0                                               # 줄눈 높이(벽과 조각 바깥 면에서 나온 양)
G0 = 1.0                                               # 핀을 내렸을 때 줄눈 끝끼리의 옆 틈
PR = HR - 2 * TH - G0                                  # 조각 바깥 면(줄눈 골) 반 폭
SLOPE = 0.15                                           # 쐐기 빗면 기울기(설계표 값)
WB = 12.0                                              # 쐐기 핀 아래 반 폭
CL = 0.35                                              # 쐐기 면과 조각 안쪽 면의 틈
PT = DEPTH - 1.5                                       # 조각 윗끝 = 빗면이 끝나는 곳(구멍 입구보다 낮음: 돌 윗면과 조각 사이에 손가락이 끼는 모서리가 없음)
NK = WB - SLOPE * PT                                   # 쐐기 핀 목 반 폭
RIDGE_A = (8.0, 15.0, 22.0, 29.0)                      # 벽 줄눈의 아랫면(받는 면) 높이
VP = 1.5                                               # 조각 줄눈 윗면이 벽 줄눈 아랫면보다 낮은 거리
PIN_Y = PT + 9.0                                       # 가로 꼬치 높이
HEAD_Y = PIN_Y + 6.0                                   # 쐐기 핀 윗끝
LEG_IN, LEG_OUT = NK + 0.5, NK + 6.5                   # 고리 다리
YOKE0, YOKE1, TIE_Y = PIN_Y + 10.0, PIN_Y + 18.0, PIN_Y + 14.0
PIN_L = 30

# ═════════════════ 앞뒤 ═════════════════
Z0 = 5.0                                               # 돌 뒷면
Z1 = 14.0                                              # 구멍 뒷벽
Z2 = 27.2                                              # 조각 칸의 앞
Z3 = 39.7                                              # 돌 앞면
ZP0, ZP1 = 14.3, 26.9                                  # 조각, 고리
Z_C = (ZP0 + ZP1) / 2                                  # 꼬치, 끈, 도르래 가운데
BAR_Z, BAR_HW, BAR_ST = 27.3, 4.5, 5.5                 # 빗장 뒷면, 반 폭, 곧은 옆면 높이(그 위는 45도 지붕)
BARS_Y = (19.0,)
BAR_FIT = 0.12

# ═════════════════ 도르래, 손잡이, 받침틀 ═════════════════
H_W1, H_W2 = "H14", "P14"
W1, W2 = K.hole(H_W1), K.hole(H_W2)                    # (-30, 150), (50, 150)
H_PEG = ["F11", "F15", "I11", "I15", "N11", "N15", "P11", "S11", "S15"]
RP, ROPE_D = 10.0, 1.5
FL, FLOOR = 12.0, RP - ROPE_D / 2
HX = W2[0] + RP
H_Y0, H_Y1, H_HW, H_HOLE = 44.0, 66.0, 7.0, 61.0
HOLE_R = 1.5
SMAX = H_Y0 - K.BASE_TOP                               # 손잡이가 바닥판에 닿기까지
Z_PL = 4.0
ZB, ZF = Z_C - 6.0, Z_C + 6.0
SH_R, POST_W, BORE_W = 9.0, 6.0, 12.8
Z_POST = ZF + 0.3
CAP_Z0, CAP_Z1, CAP_R = ZF + 0.4, ZF + 5.4, 8.0
SK_AX, SK_PEG = 35, 10
Z_IN = -K.BOARD_T + SK_AX + 0.2


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=2.0):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def along_x(yz, x0, x1):
    """(y, z) 윤곽을 x 쪽으로 뽑은 입체"""
    return K.prism(yz, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def drop(r, y, z):
    """가로(x 쪽) 구멍의 눈물 꼴 단면: 지붕 45도(받침 없이 뽑힘)"""
    s = r / math.sqrt(2)
    return unary_union([circ(r, (y, z), 64), Polygon([(y - s, z + s), (y + s, z + s), (y, z + r * math.sqrt(2))])])


def W(g, dx=0.0, dy=0.0):
    """돌 좌표(구멍 바닥 가운데 = 원점)의 윤곽을 세계로"""
    return affinity.translate(g, XS + dx, YF + dy)


# ═════════════════ 평면 윤곽(돌 좌표) ═════════════════
def mirror(g, sign):
    """왼쪽(-1) 모양을 sign 쪽으로"""
    return g if sign < 0 else affinity.scale(g, -1, 1, origin=(0, 0))


def wall_ridge(a):
    """왼쪽 벽 줄눈: 아랫면이 평평(조각을 받음), 윗면은 45도"""
    return Polygon([(-HR - 0.01, a), (-HR + TH, a), (-HR + TH, a + 1.5), (-HR - 0.01, a + 1.5 + TH + 0.01)])


def pack_ridge(b):
    """왼쪽 조각 줄눈: 윗면이 평평, 아랫면은 45도"""
    return Polygon([(-PR + 0.01, b), (-PR - TH, b), (-PR - TH, b - 1.5), (-PR + 0.01, b - 1.5 - TH - 0.01)])


@lru_cache(None)
def stone_box():
    return box(-HALF_W, -FLOOR_T, HALF_W, DEPTH)


@lru_cache(None)
def stone_section():
    g = stone_box().difference(box(-HR, 0, HR, DEPTH + 3))
    ridges = [mirror(wall_ridge(a), sg) for a in RIDGE_A for sg in (-1, 1)]
    return unary_union([g, *ridges])


def side_outline(sign=-1):
    """채움 조각(sign -1 왼쪽, +1 오른쪽): 바깥은 곧고 안쪽은 비스듬(위가 두껍고 아래가 얇음)"""
    body = Polygon([(-PR, 0), (-(WB + CL), 0), (-(NK + CL), PT), (-PR, PT)])
    return mirror(unary_union([body, *(pack_ridge(a - VP) for a in RIDGE_A)]), sign)


def center_outline():
    """가운데 쐐기 핀: 아래가 넓고 위에 곧은 목"""
    return Polygon([(-WB, 0), (WB, 0), (NK, PT), (NK, HEAD_Y), (-NK, HEAD_Y), (-NK, PT)])


def shackle_outline():
    legs = [box(-LEG_OUT, PIN_Y - 6, -LEG_IN, YOKE0 + 1), box(LEG_IN, PIN_Y - 6, LEG_OUT, YOKE0 + 1)]
    return unary_union([*legs, rounded(-LEG_OUT, YOKE0, LEG_OUT, YOKE1, 2.0)]).difference(circ(HOLE_R, (0, TIE_Y), 48))


def bar_yz(y, e=0.0):
    b = BAR_Z
    return Polygon([(y - BAR_HW - e, b - e), (y + BAR_HW + e, b - e), (y + BAR_HW + e, b + BAR_ST + 0.41 * e),
                    (y, b + BAR_ST + BAR_HW + 1.41 * e), (y - BAR_HW - e, b + BAR_ST + 0.41 * e)])


# ═════════════════ 돌, 조각 입체(돌 좌표 x, y + 세계 z) ═════════════════
@lru_cache(None)
def stone_local():
    m = K.prism(stone_box(), Z0, Z1) + K.prism(stone_section(), Z1 - 0.01, Z3)
    for y in BARS_Y:
        m -= along_x(bar_yz(y, BAR_FIT), -HALF_W - 1, HALF_W + 1)
    return m


@lru_cache(None)
def bar_local(y):
    return along_x(bar_yz(y), -HALF_W, HALF_W)


def pin_holed(outline, d):
    g = K.prism(outline, ZP0, ZP1)
    return g - along_x(drop(d / 2, PIN_Y, Z_C), -HALF_W, HALF_W)


@lru_cache(None)
def side_local(sign):
    return K.prism(side_outline(sign), ZP0, ZP1)


@lru_cache(None)
def center_local():
    return pin_holed(center_outline(), K.TURN_D)


@lru_cache(None)
def shackle_local():
    return pin_holed(shackle_outline(), K.FIT_D)


@lru_cache(None)
def pin_local():
    return cyl(K.SKEWER_D / 2, -PIN_L / 2, PIN_L / 2, n=32).rotate((0, 90, 0)).translate((0, PIN_Y, Z_C))


def place(m, dx=0.0, dy=0.0):
    return m.translate((XS + dx, YF + dy, 0))


# ═════════════════ 움직임 ═════════════════
def kin(s, e=0.0):
    """쐐기 핀을 s 올린 자세: (조각이 옆으로 간 거리, 조각이 올라간 거리, 돌이 올라간 거리). e: 윤곽이 한쪽으로 통통한 양"""
    c, gap, vp = CL - 2 * e, G0 + TH - 2 * e, max(VP - 2 * e, 0.0)
    ue = vp + (gap + c) / SLOPE                        # 줄눈이 골까지 들어가는 핀 높이
    if s >= ue:
        return gap, vp + s - ue, s - ue
    p = min(s, vp)
    return min(max(SLOPE * (s - p) - c, 0.0), gap), p, 0.0


def engage_at(e=0.0):
    c, gap, vp = CL - 2 * e, G0 + TH - 2 * e, max(VP - 2 * e, 0.0)
    return vp + (gap + c) / SLOPE


def lift(s, e=0.0):
    """손잡이를 s 당긴 자세의 움직이는 입체"""
    dx, py, su = kin(s, e)
    return {"돌": place(stone_local(), 0, su), **{f"빗장 {i + 1}": place(bar_local(y), 0, su) for i, y in enumerate(BARS_Y)},
            "왼쪽 조각": place(side_local(-1), -dx, py), "오른쪽 조각": place(side_local(1), dx, py), "쐐기 핀": place(center_local(), 0, s),
            "고리": place(shackle_local(), 0, s), "가로 꼬치": place(pin_local(), 0, s),
            "손잡이": handle_local().translate((0, -s, 0)), "끈": rope_band(s)}


# ═════════════════ 도르래, 손잡이, 끈, 받침틀 ═════════════════
def handle_outline(dy=0.0):
    return rounded(HX - H_HW, H_Y0 + dy, HX + H_HW, H_Y1 + dy, 6.0)


@lru_cache(None)
def handle_plan():
    return handle_outline().difference(circ(HOLE_R, (HX, H_HOLE), 48))


@lru_cache(None)
def handle_local():
    return K.prism(handle_plan(), ZB, ZF)


def rope_line(s):
    a1 = [(W1[0] + RP * math.cos(a), W1[1] + RP * math.sin(a)) for a in np.linspace(math.pi, math.pi / 2, 24)]
    a2 = [(W2[0] + RP * math.cos(a), W2[1] + RP * math.sin(a)) for a in np.linspace(math.pi / 2, 0.0, 24)]
    return LineString([(XS, YF + TIE_Y + s), *a1, *a2, (HX, H_HOLE - s)])


ROPE_LEN = rope_line(0.0).length


def rope_band(s):
    return K.prism(rope_line(s).buffer((ROPE_D - 0.08) / 2, 8), Z_C - 0.7, Z_C + 0.7)


@lru_cache(None)
def plate_outline():
    return rounded(-57.0, 112.0, 87.0, 169.0, 6.0)


def all_holes_xy():
    return [W1, W2, *(K.hole(h) for h in H_PEG)]


@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL)
    for c in (W1, W2):
        m += cyl(SH_R, Z_PL - 0.01, ZB - 0.6, c) + cyl(POST_W, ZB - 0.7, Z_POST, c)
    for c in all_holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


def revolve(prof, bore):
    pts = [(0.0, prof[0][1]), *prof, (0.0, prof[-1][1])]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in pts]], mf.FillRule.NonZero)
    return mf.Manifold.revolve(cs, 128) - cyl(bore / 2, prof[0][1] - 1, prof[-1][1] + 1)


@lru_cache(None)
def pulley_local():
    d = FL - FLOOR
    return revolve([(FL, ZB), (FL, Z_C - 0.9 - d), (FLOOR, Z_C - 0.9), (FLOOR, Z_C + 0.9), (FL, Z_C + 0.9 + d), (FL, ZF)], BORE_W)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z1 - CAP_Z0) - cyl(K.FIT_D / 2, -1.0, Z_IN - CAP_Z0, n=64)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in all_holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": base_solid(), "받침틀": frame_asm()}
    for i, (h, c) in enumerate(((H_W1, W1), (H_W2, W2))):
        d[f"축 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_AX)
        d[f"도르래 {h}"] = pulley_local().translate((c[0], c[1], 0))
        d[f"마개 {h}"] = cap_solid().translate((c[0], c[1], CAP_Z0))
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="493-stone.stl", label="돌(제비꼬리 꼴 구멍이 앞에서 보이는 덩이)", count=1, make=lambda: flat_make(stone_local()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 돌색"),
    dict(file="493-bar.stl", label="앞 빗장(지붕 꼴 막대)", count=1, make=lambda: flat_make(bar_local(BARS_Y[0])),
         pose="넓고 평평한 면을 바닥에 놓고 뽑아요(뾰족한 쪽이 위). 벽 4겹"),
    dict(file="493-pack-left.stl", label="왼쪽 채움 조각", count=1, make=lambda: flat_make(side_local(-1)), pose="평평한 뒷면을 바닥에. 벽 4겹, 층 0.2, 초록"),
    dict(file="493-pack-right.stl", label="오른쪽 채움 조각", count=1, make=lambda: flat_make(side_local(1)), pose="평평한 뒷면을 바닥에. 벽 4겹, 층 0.2, 파랑"),
    dict(file="493-wedge.stl", label="가운데 쐐기 핀", count=1, make=lambda: flat_make(center_local()), pose="평평한 뒷면을 바닥에. 벽 4겹, 채움 40퍼센트, 주황"),
    dict(file="493-shackle.stl", label="고리(말굽 꼴)", count=1, make=lambda: flat_make(shackle_local()), pose="평평한 뒷면을 바닥에. 벽 4겹, 채움 40퍼센트, 짙은 회색"),
    dict(file="493-frame.stl", label="도르래 받침틀(판 + 축 기둥 둘)", count=1, make=lambda: flat_make(frame_asm()), pose="평평한 뒷면을 바닥에. 벽 4겹, 나무색"),
    dict(file="493-pulley.stl", label="도르래(홈 바퀴)", count=2, make=lambda: flat_make(pulley_local()), pose="평평한 면을 바닥에. 벽 4겹"),
    dict(file="493-cap.stl", label="마개", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에"),
    dict(file="493-handle.stl", label="줄 손잡이", count=1, make=lambda: flat_make(handle_local()), pose="평평한 면을 바닥에"),
]
SKEWERS = [
    dict(len=PIN_L, count=1, use="고리와 쐐기 핀 목을 가로로 꿰는 핀", at=[]),
    dict(len=SK_AX, count=2, use="도르래 축(받침틀 기둥 속)", at=[H_W1, H_W2]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
CORD_CM = int(math.ceil((ROPE_LEN + 110.0) / 50.0) * 5)
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 무게와 힘 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 g, x, y, z) — z 쪽으로 쌓아 뽑음"""
    b = m.bounding_box()
    tot = mx = my = mz = 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= 1.0:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * 0.5 * RHO
                c = p.centroid
                tot, mx, my, mz = tot + dv, mx + dv * c.x, my + dv * c.y, mz + dv * z
    return tot, mx / tot, my / tot, mz / tot


@lru_cache(None)
def weights():
    stone = [mass_props(stone_local()), *(mass_props(bar_local(y), True) for y in BARS_Y)]
    lewis = [mass_props(m, True) for m in (side_local(-1), side_local(1), center_local(), shackle_local())]
    tot = lambda q: (sum(v[0] for v in q), *(sum(v[0] * v[i] for v in q) / sum(v[0] for v in q) for i in (1, 2, 3)))   # noqa: E731
    return dict(stone=tot(stone), lewis=tot(lewis), all=tot(stone + lewis), handle=mass_props(handle_local(), True)[0],
                stone_full=mass_props(stone_local(), True)[0])


def hang_tilt():
    """들렸을 때 돌이 가로 꼬치 둘레로 앞뒤로 기우는 각(도)과 돌 뒤 아래 모서리의 z"""
    w = weights()["all"]
    a = math.atan2(w[3] - Z_C, PIN_Y - w[2])
    ry, rz = -FLOOR_T - PIN_Y, Z0 - Z_C
    return math.degrees(a), Z_C + rz * math.cos(a) + ry * math.sin(a)


# ═════════════════ 끼임 ═════════════════
FAR = (0.0, 700.0)                                     # 아직 안 넣은 부품은 멀리 둠
DOWN = DEPTH + 8.0                                     # 위에서 넣는 거리


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    d = {"돌 옆벽": ("S", fat(W(stone_section())), Z3),
         "돌 뒷벽": ("S", fat(W(stone_box())), Z1),
         **{f"빗장 {i + 1}": ("S", fat(W(box(-HALF_W, y - BAR_HW, HALF_W, y + BAR_HW))), BAR_Z + BAR_ST + BAR_HW) for i, y in enumerate(BARS_Y)},
         "왼쪽 조각": ("A", fat(W(side_outline(-1))), ZP1),
         "오른쪽 조각": ("B", fat(W(side_outline(1))), ZP1),
         "쐐기 핀": ("C", fat(W(center_outline())), ZP1),
         "고리": ("K", fat(W(shackle_outline())), ZP1),
         "가로 꼬치": ("N", fat(W(box(-PIN_L / 2, PIN_Y - K.SKEWER_D / 2, PIN_L / 2, PIN_Y + K.SKEWER_D / 2))), Z_C + K.SKEWER_D / 2),
         "손잡이": ("G", fat(handle_outline()), ZF),
         "도르래 1": ("fix", fat(circ(FL, W1)), ZF), "도르래 2": ("fix", fat(circ(FL, W2)), ZF),
         "마개 1": ("fix", fat(circ(CAP_R, W1)), CAP_Z1), "마개 2": ("fix", fat(circ(CAP_R, W2)), CAP_Z1),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], -2.0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "뒤판과 받침틀 판": ("fix", fat(unary_union([plate_outline(), box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])])), Z_PL)}
    return d


def pose(S=(0, 0), A=(0, 0), B=(0, 0), C=(0, 0), Kk=(0, 0), N=(0, 0), G=(0, 0)):
    return {k: (0.0, (float(v[0]), float(v[1]))) for k, v in zip("SABCKNG", (S, A, B, C, Kk, N, G))}


def lift_pose(s, e):
    dx, py, su = kin(s, e)
    return pose(S=(0, su), A=(-dx, py), B=(dx, py), C=(0, s), Kk=(0, s), N=(0, s), G=(0, -s))


def lower_pose(t, e):
    """돌을 내려놓고 핀을 밀어 내리는 길: 조각은 아무것도 오므려 주지 않아서 벌어진 자리에 남음(돌이 땅에 닿으면 조각은 바닥으로 내려앉음)"""
    s = SMAX - t
    su = max(s - engage_at(e), 0.0)
    py = su + min(max(VP - 2 * e, 0.0), s)
    g = G0 + TH - 2 * e
    return pose(S=(0, su), A=(-g, py), B=(g, py), C=(0, s), Kk=(0, s), N=(0, s), G=(0, -s))


def paths():
    same = "조각이 곧게 오르내리거나 옆으로 가는 길이라 둘레 오차와 상관없이 같음"
    g = G0 + TH
    return [
        X.Path("손잡이를 당겨 조각을 벌리고 돌 들어 올리기", lift_pose, 0.0, SMAX, "oneway"),
        X.Path("돌을 내려놓고 핀 밀어 내리기(조각은 벌어진 채)", lower_pose, 0.0, SMAX, "oneway"),
        X.Path("핀을 내린 채 세 조각을 함께 들어 빼기", lambda t, e: pose(A=(0, t), B=(0, t), C=(0, t), Kk=(0, t), N=(0, t)), 0.0, DOWN, "swing", same=same),
        X.Path("핀을 내린 뒤 벌어져 있는 두 조각의 윗끝을 손으로 안으로 밀기", lambda t, e: pose(A=(-(g - t), 0), B=(g - t, 0)), 0.0, g, "swing",
               hand=[("A", (XS - 12.0, YF + PT)), ("B", (XS + 12.0, YF + PT))], same=same),
        X.Path("쐐기 핀을 손으로 넣고 빼기", lambda t, e: pose(A=FAR, B=FAR, C=(0, t), Kk=FAR, N=FAR), 0.0, DOWN, "swing", same=same),
        X.Path("왼쪽 조각을 손으로 넣고 빼기", lambda t, e: pose(A=(0, t), B=FAR, Kk=FAR, N=FAR), 0.0, DOWN, "swing", same=same),
        X.Path("오른쪽 조각을 손으로 넣고 빼기", lambda t, e: pose(B=(0, t), Kk=FAR, N=FAR), 0.0, DOWN, "swing", same=same),
        X.Path("고리를 씌우고 벗기기", lambda t, e: pose(Kk=(0, t), N=FAR), 0.0, 30.0, "swing", same=same),
        X.Path("가로 꼬치를 손으로 밀어 넣고 빼기", lambda t, e: pose(N=(t, 0)), 0.0, PIN_L + 2.0, "swing", same=same),
        X.Path("놓인 돌을 손으로 잡고 좌우로 밀기", lambda t, e: pose(S=(t, 0), A=(t, 0), B=(t, 0), C=(t, 0), Kk=(t, 0), N=(t, 0)), -30.0, 52.0, "swing", same=same),
    ]


def plays():
    g = 0.4
    return {k: [(0.0, g, 0.0), (0.0, -g, 0.0)] for k in "ABC"}


def finger_solids(path, t, e):
    p = {q.name: q for q in paths()}[path].fn(float(t), e)
    mv = lambda m, g: place(m, *p[g][1])                                       # noqa: E731
    parts = [mv(stone_local(), "S"), *(mv(bar_local(y), "S") for y in BARS_Y), mv(side_local(-1), "A"), mv(side_local(1), "B"),
             mv(center_local(), "C"), mv(shackle_local(), "K"), mv(pin_local(), "N"), handle_local().translate((*p["G"][1], 0))]
    return [*statics().values(), *parts]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(),
                   no_play={"S": "바닥판에 놓였거나 끈에 매달려 흔들림", "K": "가로 꼬치에 매달려 흔들림", "N": "구멍에 끼움", "G": "끈에 매달려 흔들림"},
                   rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def face(g, z, dx, dy):
        x0, y0, x1, y1 = g.bounds
        return [np.array((x + dx, y + dy, z)) for x in np.linspace(x0 + 0.7, x1 - 0.7, 9) for y in np.linspace(y0 + 1, y1 - 1, 17) if g.contains(Point(x, y))]

    def solids(s):
        return [m for n, m in {**statics(), **lift(s)}.items() if n not in ("뒤판", "끈")]
    eye = X.model_eye((-0.05, 1.75, 5.3), (-0.05, 1.66, 0.0), (XS + 27.0, 60.0, Z_C), 50.0)
    return X.seen({"왼쪽 채움 조각": lambda s: face(W(side_outline(-1)), ZP1 + 0.05, -kin(s)[0], kin(s)[1]), "쐐기 핀": lambda s: face(W(center_outline()), ZP1 + 0.05, 0.0, s),
                   "오른쪽 채움 조각": lambda s: face(W(side_outline(1)), ZP1 + 0.05, kin(s)[0], kin(s)[1]), "구멍 벽": lambda s: face(W(stone_section()), Z3 + 0.05, 0.0, kin(s)[2])},
                  solids, [0.0, engage_at() / 2, engage_at(), SMAX], eye)


def hollow(h, b):
    """눕혀 뽑는 살의 판 안 굽힘 단면 계수 mm3: 폭 h(힘 쪽), 앞뒤 b, 옆벽 4겹과 위아래 껍데기만"""
    return (b * h ** 3 - (b - 2 * X.SKIN) * max(h - 2 * X.WALL, 0.0) ** 3) / (6 * h)


def wedge_normal(mu):
    """끈 50 N 일 때 한쪽 조각이 벽을 미는 힘(쐐기 면 마찰 mu)"""
    return X.HOLD / 2 / (SLOPE + mu)


def bar_modulus():
    """앞 빗장(지붕 꼴)의 앞뒤 굽힘 단면 계수 mm3: 벽 4겹과 위아래 1.2 mm 만"""
    g = bar_yz(0.0)
    inner = g.buffer(-X.SKIN, join_style=2).intersection(box(-BAR_HW + X.WALL, -99, BAR_HW - X.WALL, 999))
    h = g.difference(inner)
    z0, z1 = BAR_Z, BAR_Z + BAR_ST + BAR_HW
    zs = np.linspace(z0, z1, 1001)
    w = np.array([h.intersection(LineString([(-50, z), (50, z)])).length for z in zs])
    zc = (w * zs).sum() / w.sum()
    return float((w * (zs - zc) ** 2).sum() * (zs[1] - zs[0]) / max(zc - z0, z1 - zc))


def stress_rows():
    H = X.HOLD
    t = ZP1 - ZP0
    half = H / 2
    tooth = t - 0.8                                      # 앞뒤 모서리를 뺀 줄눈 폭
    root = 1.5 + TH                                      # 줄눈 뿌리 높이
    yoke_h = YOKE1 - YOKE0
    span = LEG_IN + LEG_OUT
    arm = (LEG_IN + LEG_OUT) / 2 - NK / 2
    hz = Z_C - (ZB - 0.6)
    F2 = math.sqrt(2) * H
    zyoke = (t * yoke_h ** 3 - (t - 2 * X.SKIN) * (yoke_h - 2 * X.WALL) ** 3) / (6 * yoke_h)
    N = wedge_normal(0.15)                               # 미끄러운 쪽으로 잡은 쐐기 면 마찰
    mid = (side_outline(-1).intersection(box(-99, PT / 2 - 0.05, 99, PT / 2 + 0.05)).bounds)
    wmid = mid[2] - mid[0]
    return [("줄눈 하나가 조각 하나의 몫(25 뉴턴)을 혼자 받음: 뿌리 전단", half / (root * tooth), X.LIM_X / 2),
            ("줄눈 하나의 굽힘", half * TH / (tooth * root ** 2 / 6), X.LIM_P),
            ("줄눈 물림 면 누름", half / (TH * tooth), X.LIM_P),
            ("돌 옆벽(쐐기가 벽을 미는 힘)", N * DEPTH / 2 / ((Z3 - Z1) * (HALF_W - HR) ** 2 / 6), X.LIM_P),
            ("쐐기 핀 목 가로 구멍 자리에 당김", X.KT_HOLE * H / (2 * NK * (t - K.TURN_D)), X.LIM_P),
            ("가로 꼬치(고리 두 다리에 걸치고 가운데를 쐐기 핀이 누름)", X.skewer(half * arm, 1.0, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("고리 다리(가로 구멍 자리에 당김)", X.KT_HOLE * half / ((LEG_OUT - LEG_IN) * (t - K.FIT_D)), X.LIM_P),
            ("고리 윗대(가운데 끈 구멍 자리)", H * span / 4 / (zyoke * (yoke_h - 2 * HOLE_R) / yoke_h), X.LIM_P),
            ("고리 다리(다리 끝을 옆에서 50 뉴턴)", H * (YOKE0 - (PIN_Y - 6)) / hollow(LEG_OUT - LEG_IN, t), X.LIM_P),
            ("쐐기 핀 윗끝을 옆에서 50 뉴턴(조각 윗끝에서부터)", H * (HEAD_Y - PT) / hollow(2 * NK, t), X.LIM_P),
            ("채움 조각을 빼서 두 끝을 받치고 가운데를 옆으로 50 뉴턴", H * PT / 4 / hollow(wmid, t), X.LIM_P),
            ("줄 손잡이 끈 구멍 둘레(아래로 50 뉴턴)", X.KT_HOLE * H / ((2 * H_HW - 2 * HOLE_R) * (ZF - ZB - 2 * X.SKIN)), X.LIM_P),
            ("앞 빗장(가운데를 앞에서 50 뉴턴, 지붕 꼴 속 빈 단면)", H * 2 * HR / 4 / bar_modulus(), X.LIM_P),
            ("도르래 축 기둥(끈 두 가닥 50 뉴턴씩 비스듬히)", X.post_stress(F2 * hz, POST_W, K.FIT_D / 2), X.LIM_X),
            ("도르래 축 기둥 밑 굵은 단", X.post_stress(F2 * (Z_C - Z_PL), SH_R, K.FIT_D / 2), X.LIM_X),
            ("마개를 옆으로 50 뉴턴(기둥 뿌리)", X.post_stress(H * (CAP_Z1 - (ZB - 0.6)), POST_W, K.FIT_D / 2), X.LIM_X)]


def teeth(e):
    """윤곽 오차 e 에서: (핀 내린 채 곧게 들어 낼 때 돌과 겹친 넓이 최대, 벌어진 조각이 돌에 걸리기까지 오르는 거리, 1 mm 더 올릴 때 겹친 넓이, 물림 깊이, 오므리고 들 때 겹친 넓이 최대)"""
    fat = lambda g: g.buffer(e, join_style=2) if e else g                      # noqa: E731
    st, L = fat(stone_section()), fat(side_outline(-1))
    mv = lambda g, x, y: affinity.translate(g, x, y)                           # noqa: E731
    push = max(-(CL - 2 * e), 0.0)                       # 통통하면 핀이 조각을 조금 밀어 놓음
    out = max(mv(mv(L, -push, 0), 0, float(y)).intersection(st).area for y in np.arange(max(2 * e, 0.0), DOWN, 0.25))
    gap, vp = G0 + TH - 2 * e, max(VP - 2 * e, 0.0)
    wide = mv(L, -gap, 0)
    stop = next((float(y) for y in np.arange(max(2 * e, 0.0), 8.0, 0.05) if mv(wide, 0, float(y)).intersection(st).area > 0.02), 8.0)
    block_ = mv(wide, 0, stop + 1.0).intersection(st).area
    deep = (HR - TH - e) - (-mv(wide, 0, vp).bounds[0])
    back = max(mv(L, -(gap - d), max(vp, 2 * e)).intersection(st).area for d in np.linspace(0.0, gap - push, 21))
    return out, stop, block_, -deep, max(back, out)


def anchors():
    pegs = [K.hole(h) for h in H_PEG]
    T = X.HOLD
    more = {"끈 두 가닥": [[((W1[0], W1[1], Z_C), np.array((T * -0.0, -T, 0.0))), ((W1[0], W1[1], Z_C), np.array((T, 0.0, 0.0))),
                        ((W2[0], W2[1], Z_C), np.array((-T, 0.0, 0.0))), ((W2[0], W2[1], Z_C), np.array((0.0, -T, 0.0)))]]}
    return X.anchor_pull(plate_outline(), pegs, {"마개 1": [(W1[0], W1[1], CAP_Z1)], "마개 2": [(W2[0], W2[1], CAP_Z1)]}, more)


def first_block(parts, stone, d, top=12.0):
    """조각들을 d 쪽으로 옮겨 돌에 처음 걸리는 거리"""
    u = parts[0]
    for p in parts[1:]:
        u += p
    return X.first_stop(u, [stone], d, top)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    stone = place(stone_local())
    rows.add("자리: 축과 틀 꼬치가 뒤판 구멍에, 둘레 살 2 mm 이상, 돌과 손잡이가 바닥판 윗면 아래로 안 내려감, 들린 돌이 도르래에 안 닿음",
             all(K.name_of(*K.hole(h)) == h for h in (H_W1, H_W2, *H_PEG))
             and all(plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in all_holes_xy())
             and plate_outline().bounds[3] <= K.BOARD_Y[1] and abs(YF - FLOOR_T - K.BASE_TOP) < 1e-9
             and H_Y0 - SMAX >= K.BASE_TOP - 1e-9 and W1[1] - FL - (YF + YOKE1 + SMAX) >= 16.0,
             f"도르래 {H_W1}, {H_W2}, 틀 {', '.join(H_PEG)}. 돌 아래 끝 {YF - FLOOR_T:g}(바닥판 윗면 {K.BASE_TOP:g}), 손잡이는 {SMAX:g} mm 당기면 바닥판에 닿아 멈춤, 그때 고리 위와 도르래 아래 틈 {W1[1] - FL - (YF + YOKE1 + SMAX):.1f}")
    mouth = 2 * (HR - TH)
    tt = {e: teeth(e) for e in (0.0, 0.3, -0.3)}
    lab = {0.0: "그린 대로", 0.3: "0.3 통통", -0.3: "0.3 홀쭉"}
    rows.add("핀을 내린 채로는 세 조각이 구멍에서 그냥 빠짐(둘레 오차 0.3 안팎까지)", all(v[0] < 0.02 for v in tt.values()),
             f"입구(줄눈 끝 사이) {mouth:g}, 조각 둘의 줄눈 끝 사이 {2 * (PR + TH):g}. 곧게 들어 낼 때 돌과 겹친 넓이: " + ", ".join(f"{lab[e]} {v[0]:.3f}" for e, v in tt.items()))
    ue = {e: engage_at(e) for e in tt}
    rows.add("요점: 쐐기 핀을 당기면 조각이 벌어져 줄눈이 물리고, 그 뒤에 돌이 따라 올라옴",
             all(v[3] >= 0.7 and v[2] > 0.3 and v[1] <= VP + 0.7 for v in tt.values()) and all(SMAX - u >= 8.0 for u in ue.values()),
             "; ".join(f"{lab[e]}: 한쪽 벌어짐 {G0 + TH - 2 * e:.1f}, 핀이 {ue[e]:.1f} 올라가면 골까지 들어감(그 뒤 돌이 {SMAX - ue[e]:.1f} 올라감), 줄눈 물림 {tt[e][3]:.2f}, 조각은 {tt[e][1]:.2f} 오르면 걸림" for e in tt))
    z0_ = lift(SMAX)
    held = first_block([z0_["왼쪽 조각"], z0_["오른쪽 조각"]], z0_["돌"], (0, 1, 0))
    rows.add("벌어진 채로는 조각이 위로 안 빠짐(실제 입체)", held[1] > 0.5 and held[0] < 2.0, f"돌을 든 자세에서 두 조각을 위로 옮기면 {held[0]:.2f} mm 에서 걸림")
    rows.add("마찰만으로는 못 드는 까닭(줄눈을 낸 근거)", 0.35 < SLOPE + 0.35,
             f"벽 마찰이 빗면 기울기 {SLOPE:g} 더하기 빗면 마찰보다 커야 조각이 안 미끄러짐. 같은 PLA 면은 둘 다 0.35 안팎이라 {0.35:.2f} 대 {SLOPE + 0.35:.2f}. 쐐기 각을 0 으로 해도 같아지기만 함")
    rows.add("돌을 내려놓고 핀을 밀어 내린 뒤 조각 윗끝을 오므리면 다시 풀려 빠짐", all(v[4] < 0.02 for v in tt.values()),
             "벌어진 자리에서 안으로 밀고 곧게 들어 낼 때 돌과 겹친 넓이: " + ", ".join(f"{lab[e]} {v[4]:.3f}" for e, v in tt.items()) + ". 핀은 스스로 안 내려가서(빗면 기울기 0.15) 손으로 밀어 내려야 함")
    od = X.assembly([S0["뒤판"], S0["바닥판"]], [
        ("돌", stone, (0, 1, 0), 30),
        ("빗장 1", place(bar_local(BARS_Y[0])), (1, 0, 0), 70),
        ("쐐기 핀", place(center_local()), (0, 1, 0), DOWN),
        ("왼쪽 조각", place(side_local(-1)), (0, 1, 0), DOWN),
        ("오른쪽 조각", place(side_local(1)), (0, 1, 0), DOWN),
        ("고리", place(shackle_local()), (0, 1, 0), 30),
        ("가로 꼬치", place(pin_local()), (1, 0, 0), PIN_L + 2),
        ("받침틀", S0["받침틀"], (0, 0, 1), 40), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], (0, 0, 1), 40) for h in H_PEG),
        *((n, S0[n], (0, 0, 1), 45) for h in (H_W1, H_W2) for n in (f"축 꼬치 {h}", f"도르래 {h}", f"마개 {h}")),
        ("손잡이", handle_local(), (0, 0, 1), 30)])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("넣는 차례대로 실제로 들어감(쐐기 핀을 먼저, 채움 조각은 그 양옆에 위에서, 꼬치는 옆에서)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    v, who, n = X.overlap(S0, lambda s: {k: m for k, m in lift(s).items() if k != "끈"}, [float(s) for s in np.linspace(0, SMAX, 25)])
    v2, who2, _ = X.overlap(S0, lambda s: {"끈": rope_band(s)}, [0.0, SMAX / 2, SMAX])
    rows.add("실제 입체끼리 겹침 0(당기기 25자세, 끈은 고정 부품과)", max(v, v2) <= X.TOL_V,
             f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈 {v2:.4f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    w = weights()
    heavy = (w["stone_full"] + w["lewis"][0]) * G9
    need = max((w["all"][0] - w["handle"]) * G9, heavy) * math.exp(0.3 * math.pi / 2 * 2)
    tilt, back = hang_tilt()
    rows.add("손 힘과 걸림: 손잡이를 당기는 힘이 6.67 뉴턴 아래, 손잡이 무게로는 돌이 안 들림, 매달린 돌이 뒤판에 안 닿음",
             need <= X.HAND_LIM and w["handle"] * 4 < w["all"][0] and back > 0.5,
             f"돌과 루이스 {w['all'][0]:.0f} g(돌을 속까지 채워 뽑으면 {heavy / G9:.0f} g), 손잡이 {w['handle']:.1f} g, 도르래 끈 마찰 0.3 으로 셈해 {need:.2f} 뉴턴. 매달리면 앞뒤로 {tilt:.1f}도 기울고 뒤 아래 모서리는 뒤판 앞 {back:.1f} mm")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 돌, 빗장, 채움 조각, 쐐기 핀, 고리, 가로 꼬치, 손잡이, 도르래, 마개, 바닥판, 판(당기기, 빼기, 손으로 넣고 빼기, 돌 밀기)")
    rows.add(f"끈이 도르래를 무는 자리: 손 10 뉴턴 당김이면 손가락에 {X.PINCH_LIM:.1f} 뉴턴 아래", 2 * X.HAND_N <= X.PINCH_LIM,
             "끈의 당김은 손이 당기는 힘을 넘지 않아, 도르래와 끈 사이에 낀 손가락이 받는 힘은 두 가닥을 더해도 20 뉴턴 이하(끈은 휘어서 굳은 몸으로 셈하지 않음)")
    rows.stress(stress_rows(), note="잡고 누르거나 당기는 힘은 모두 50 뉴턴. 빗장 뒤에는 조각이 0.4 mm 뒤에 있으나 받치지 않는 것으로 셈")
    rows.pegs(anchors(), len(H_PEG))
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = max(p["make"]().volume() for p in PARTS) / 1000
    rows.add("출력물 하나의 부피 300 cm 세제곱 아래", vol < 300.0, f"가장 큰 것 {vol:.0f} cm 세제곱")
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and CAP_Z0 + 2.0 <= -K.BOARD_T + SK_AX <= Z_IN <= CAP_Z1 - 0.6
              and -K.BOARD_T + SK_PEG <= Z_PL and 2 * LEG_OUT <= PIN_L <= 2 * LEG_OUT + 5)
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 가로 꼬치는 고리 두 다리를 다 지남", ok_len,
             f"{CUT_TXT}. 축 앞 끝 {-K.BOARD_T + SK_AX:g}, 가로 꼬치 {PIN_L}(고리 바깥 폭 {2 * LEG_OUT:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_W1, H_W2, *H_PEG} and f"{CORD_CM} cm" in " ".join(T)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="돌에 곧은 구멍을 파고, 아래가 넓은 쐐기 핀을 가운데에, 위가 두껍고 아래가 얇은 채움 조각을 양옆에 넣어요. 핀을 내린 채로는 헐거워서 셋 다 그냥 빠져요. "
              "끈으로 핀만 끌어 올리면 넓은 아랫부분이 올라오면서 두 조각을 옆으로 벌려요. 벌어진 조각이 구멍 벽을 꽉 물면 핀은 더 올라갈 수 없고, 그때부터 돌이 함께 올라와요. "
              "돌을 내려놓고 핀을 밀어 내리면 다시 헐거워져요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈 {CORD_CM} cm도 준비해요.",
        f"도르래 받침틀을 뒤판 위쪽에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 2개를 {H_W1}, {H_W2} 구멍의 기둥 속에 뒤판 뒷면까지 꽂고, 도르래 2개를 끼운 뒤 마개를 눌러 끼워요.",
        "돌의 옆면 지붕 꼴 구멍에 앞 빗장 1개를 옆에서 끝까지 밀어 넣어요. 돌을 왼쪽 도르래 아래 바닥판에 뒤판과 조금 떨어지게 놓고, 쐐기 핀을 구멍 가운데에 빗장 뒤로 내려 넣어요.",
        "왼쪽 채움 조각과 오른쪽 채움 조각을 핀 양옆에 하나씩 위에서 내려 넣어요. 줄눈이 있는 면이 벽 쪽이에요.",
        f"고리를 쐐기 핀 목의 양옆에 걸치고, {PIN_L} mm 꼬치 1개를 옆에서 고리와 핀의 구멍에 꿰어요.",
        f"끈 {CORD_CM} cm의 한 끝을 고리 윗대의 구멍에 묶고, 왼쪽 도르래 위, 오른쪽 도르래 위를 차례로 넘겨 손잡이 구멍에 묶어요. 손잡이 아래 끝이 바닥판에서 36 mm 뜨게 길이를 맞춰요.",
        "손잡이를 천천히 아래로 당겨 보세요. 먼저 핀만 올라가며 두 조각이 벌어지고, 벽을 문 다음에 돌이 올라와요.",
        "풀 때는 돌을 내려놓고 고리를 눌러 핀을 끝까지 내려요. 가로 꼬치를 빼고 고리를 벗긴 뒤, 두 조각의 윗끝을 손가락으로 안으로 밀어요. 그러면 핀과 조각을 빼낼 수 있어요.",
    ],
    ask=["핀을 내린 채로 고리를 살짝 들 때와 손잡이를 당길 때, 채움 조각은 어떻게 다르게 움직이나요?",
         "쐐기 핀이 위가 넓다면 핀을 당길 때 어떻게 될까요?",
         "핀을 당기기 시작한 뒤 돌이 바로 올라오지 않는 까닭은 무엇일까요?"],
    simplify=[
        "책의 루이스는 매끈한 쐐기가 벽을 세게 눌러 마찰로 돌을 들어요. 플라스틱끼리는 미끄러워서, 여기서는 구멍 벽과 조각 바깥 면에 낮은 가로 줄눈을 냈어요. 쐐기가 벌려서 벽을 무는 것은 같고, 문 뒤에 버티는 것이 마찰 대신 줄눈이에요.",
        "구멍은 실제보다 크게, 앞이 보이게 열고 빗장 하나로 조각이 앞으로 빠지지 않게 했어요. 진짜 돌은 구멍 둘레가 모두 막혀 있어요.",
        "감개 대신 도르래 두 개를 넘긴 끈을 손잡이로 당겨요. 누르는 힘 화살표는 넣지 않았어요.",
    ],
    note="모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움 15퍼센트면 돼요(쐐기 핀과 고리는 40퍼센트). 줄눈이 뭉개지지 않게 층 높이 0.2로 뽑고 줄눈은 사포질하지 않아요. "
         "돌을 사람 머리 위로 들지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "돌": ("#c9c2b4", "#6f675a"), "뒷벽": ("#6b655c", "#4d4740"), "왼": ("#2fa36b", "#1b6b45"), "오": ("#2f86c8", "#1c5680"),
       "가": ("#e0862a", "#8f5214"), "고리": ("#94a3b8", "#334155"), "빗장": ("#e9e4d8", "#6f675a"), "바퀴": ("#7fb2dd", "#1f4a7a"),
       "손잡이": ("#d9a066", "#7a4a1a"), "마개": ("#cbd5e1", "#475569"), "꼬치": ("#d9b47a", "#6b4f2a")}
ROPE_COL = "#7a5a2a"


def pin_plan(dy=0.0):
    return W(box(-PIN_L / 2, PIN_Y - K.SKEWER_D / 2, PIN_L / 2, PIN_Y + K.SKEWER_D / 2), 0, dy)


def bars_plan(dx=0.0, dy=0.0):
    return unary_union([W(box(-HALF_W, y - BAR_HW, HALF_W, y + BAR_HW), dx, dy) for y in BARS_Y])


def draw_lewis(f, s=0.0, bars=True, rest=True):
    """돌과 루이스를 앞에서. s: 당긴 거리"""
    dx, py, su = kin(s)
    f.path(W(stone_box(), 0, su), *COL["뒷벽"], 0.8, 1.0)
    f.path(W(stone_section(), 0, su), *COL["돌"], 0.8, 1.0)
    f.path(W(side_outline(-1), -dx, py), *COL["왼"], 0.8, 1.0)
    f.path(W(side_outline(1), dx, py), *COL["오"], 0.8, 1.0)
    f.path(W(center_outline(), 0, s), *COL["가"], 0.8, 1.0)
    if bars:
        f.path(bars_plan(0, su), *COL["빗장"], 0.8, 0.8)
    if rest:
        f.path(W(shackle_outline(), 0, s), *COL["고리"], 1.0, 0.95)
        f.path(pin_plan(s), *COL["꼬치"], 0.8, 0.9)


def draw_assembly():
    f = K.Fig(1760, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "가운데 쐐기 핀을 끌어 올리면 양옆 조각이 벌어져 벽을 물고, 그다음부터 돌이 따라 올라와요", "s", "start", px=True)
    f.at(700, 890, 4.2)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    f.path(plate_outline().difference(unary_union([K.fit_hole(*c) for c in all_holes_xy()])), *COL["틀"], 1.0, 1.0)
    for c in (W1, W2):
        f.path(circ(FL, c).difference(circ(BORE_W / 2, c)), *COL["바퀴"], 1.0, 0.95)
    draw_lewis(f)
    f.path(handle_plan(), *COL["손잡이"], 1.0, 0.95)
    f.path(rope_line(0.0).buffer(0.8, 8), ROPE_COL, ROPE_COL, 0.4, 1.0)
    for c in (W1, W2):
        f.path(circ(CAP_R, c), *COL["마개"], 1.0, 0.9)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    f.label(W1[0] - 8, W1[1] + 6, -118, 172, f"도르래({H_W1})", "end")
    f.label(W2[0] + 8, W2[1] + 6, 122, 172, f"도르래({H_W2})", "start")
    f.label(XS, 120.0, -118, 122, "끈", "end")
    f.label(XS - 8, YF + YOKE1 - 3, -118, 96, "고리", "end")
    f.label(XS - 10, YF + PIN_Y, -118, 80, "가로 꼬치", "end")
    f.label(XS - 11, YF + 33, -118, 64, "왼쪽 채움 조각", "end")
    f.label(XS - 26, YF + 27, -118, 48, "돌(곧은 구멍)", "end")
    f.label(XS - 27, YF + BARS_Y[0], -118, 32, "앞 빗장", "end")
    f.label(XS - 3, YF + 6, -118, 14, "쐐기 핀(아래가 넓음)", "end")
    f.label(XS + 14, YF + 7, 96, 40, "오른쪽 채움 조각", "start")
    f.label(HX, 55.0, 122, 70, "줄 손잡이", "start")
    f.text(1310, 120, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 8.0, 1350, 210
    fx = lambda z: x0 + (z + 6) * k                                                             # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 46), (Z0, Z1, "돌 뒷벽", 40), (ZP0, ZP1, "조각", 30), (BAR_Z, Z3, "빗장 자리", 40))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD_CM} cm")):
        f.text(1310, 340 + 24 * i, t_, "s", "start", px=True)
    for i, (title, s_) in enumerate((("핀을 내림: 헐거움", 0.0), ("핀을 당김: 벌어져 묾", engage_at() + 8.0))):
        f.text(1310 + 210 * i, 430, title, "t", "start", px=True)
        f.at(1400 + 210 * i + 40 * 2.8, 720, 2.8)
        draw_lewis(f, s_, bars=False)
    for i, (title, s_) in enumerate((("줄눈: 벌어지기 전(틈 1 mm)", 0.0), ("줄눈: 문 뒤(1 mm 물림)", engage_at()))):
        f.text(1310 + 210 * i, 790, title, "s", "start", px=True)
        dx, py, _ = kin(s_)
        win = box(-HR - 3, 4, -HR + 9, 26)
        f.at(1380 + 210 * i + (HR + 40) * 7.0, 990 + YF * 7.0, 7.0)
        f.path(W(stone_section().intersection(win)), *COL["돌"], 1.0, 1.0)
        f.path(W(affinity.translate(side_outline(-1), -dx, py).intersection(win)), *COL["왼"], 1.0, 1.0)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1800, 1250)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"stone": (270, 260, 4.0), "bar": (780, 260, 4.0), "pack-left": (1120, 260, 4.0), "pack-right": (1330, 260, 4.0), "wedge": (1580, 260, 4.0),
          "shackle": (240, 720, 4.0), "frame": (800, 720, 3.6), "pulley": (1280, 720, 4.6), "cap": (1500, 720, 4.6), "handle": (1680, 720, 4.6)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 1140, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"도르래와 마개는 2개씩, 나머지는 하나씩 뽑아요. 더 살 것: 끈 {CORD_CM} cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    fr = plate_outline().difference(unary_union([K.fit_hole(*c) for c in all_holes_xy()]))
    wh = unary_union([circ(FL, c).difference(circ(BORE_W / 2, c)) for c in (W1, W2)])
    caps = unary_union([circ(CAP_R, c) for c in (W1, W2)])
    st_, bars = W(stone_section()), bars_plan()
    a, b, c = W(side_outline(-1)), W(side_outline(1)), W(center_outline())
    sh, pin = W(shackle_outline()), pin_plan()
    rope, hd = rope_line(0.0).buffer(1.0, 8), handle_plan()
    base = [fr, wh, caps]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], old=[fr], new=[wh, caps], sk=[H_W1, H_W2], sk_old=H_PEG),
        dict(cap=T[3], old=base, new=[st_.difference(bars), bars, W(center_outline(), 0, 0)], arrows=[(XS + 46, YF + BARS_Y[0], XS + 33, YF + BARS_Y[0]), (XS, YF + 82, XS, YF + 64)]),
        dict(cap=T[4], old=[*base, st_, c, bars], new=[W(side_outline(-1), 0, 30), W(side_outline(1), 0, 30)], arrows=[(XS - 24, YF + 62, XS - 24, YF + 44), (XS + 24, YF + 62, XS + 24, YF + 44)]),
        dict(cap=T[5], old=[*base, st_, a, b, c, bars], new=[sh, pin], arrows=[(XS + 30, YF + PIN_Y, XS + 16, YF + PIN_Y)]),
        dict(cap=T[6], old=[*base, st_, a, b, c, bars, sh, pin], new=[rope, hd]),
        dict(cap=T[7], old=[*base, st_, a, b, c, bars, sh, pin, rope, hd], arrows=[(HX + 14, 60, HX + 14, 32), (XS - 40, 30, XS - 40, 58)]),
        dict(cap=T[8], old=[*base, st_, a, b, c, bars, sh, pin], arrows=[(XS, YF + YOKE1 + 16, XS, YF + YOKE1 + 3), (XS - 27, YF + PT - 3, XS - 13, YF + PT - 3), (XS + 27, YF + PT - 3, XS + 13, YF + PT - 3)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = lift(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=20, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[*(sk_(SK_AX, h, S_[f"축 꼬치 {h}"]) for h in (H_W1, H_W2)), *(pr("pulley", S_[f"도르래 {h}"]) for h in (H_W1, H_W2)),
                             *(pr("cap", S_[f"마개 {h}"]) for h in (H_W1, H_W2))]),
        dict(text=T[3], add=[pr("stone", m["돌"]), pr("bar", m["빗장 1"]), pr("wedge", m["쐐기 핀"])]),
        dict(text=T[4], add=[pr("pack-left", m["왼쪽 조각"]), pr("pack-right", m["오른쪽 조각"])]),
        dict(text=T[5], add=[pr("shackle", m["고리"]), sk_(PIN_L, None, m["가로 꼬치"])]),
        dict(text=T[6], add=[pr("handle", m["손잡이"]), dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=m["끈"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
