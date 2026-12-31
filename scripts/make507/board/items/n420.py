# 420 종 치는 망치 — 출력만으로 만들기
# 줄 손잡이를 당기면 줄이 높은 도르래를 넘어 망치의 꼬리를 끌어올려 망치 머리가 종 자락을 치고,
# 손을 놓으면 망치 꼬리 밑의 고무줄(용수철 노릇)이 꼬리를 아래로 당겨 머리를 곧바로 들어 종에서 떼어 놓아요(종의 울림을 막지 않게).
# 고무줄이 없으면 망치는 제 무게로 종에 기대 있게 되므로, 들어 올리는 것은 고무줄이에요.
# 원본의 판 용수철을 출력하지 않은 까닭: 드러난 1.4 mm 살이 한 손 50 N 을 견디려면 휜 모양 전체에 받침이 있어야 하는데,
#   그 받침이 자루와 살 밑에 손가락이 무는 V 자 틈(셈에서 수십 N 에서 100 N 남짓)을 만들었고, 받침 없이는 살이 부러져요.
# 원본: src/mm507/models/m420.ts, 설계표 docs/mm507-sheets/420.md (Opus 판정: 쉼 각 51.57, 닿는 각 28.17).
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위(뒤판의 1줄에서 15줄 쪽)가 +y. th = 망치 자루 각(도, 수평에서 반시계 +).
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

NO = 420
NAME = "종 치는 망치"
MODEL = "m420"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 자리 ═════════════════
H_P, H_W = "I6", "D11"                                 # 망치 축, 도르래 축
P, W = K.hole(H_P), K.hole(H_W)                        # (-20, 70), (-70, 120)
H_BELL = ["Q10", "Q11"]                                # 종을 붙드는 꼬치(아래에서 cx 를 정한 뒤 검사)
H_A = "G1"                                             # 고무줄 아래 걸이
H_PEG = ["B1", "J1", "Q1", "U1", "B8", "U12", "B14", "J14", "Q14", "U14"]
TH0, TH1 = 51.5662, 28.1667                            # 쉼, 닿는 각
# 망치(제 좌표: 원점 = 축, +x = 자루)
HUB_R, BORE_P, POST_R = 10.0, 10.8, 5.0
HW = 6.0                                               # 자루 반 폭
HEAD_A0, HEAD_A1, HEAD_H = 41.0, 55.0, 10.0
TIP_A1, TIP_H = 59.0, 4.0
TAIL_REL, RT, TAIL_H = 140.0, 40.85, 5.0               # 꼬리 각(자루에서), 줄 구멍 거리, 반 폭
HOLE_R = 1.5
# 고무줄
R_BAND = 18.0                                          # 꼬리에 고무줄을 거는 자리(축에서)
A_POST_R = 6.0                                         # 아래 걸이 기둥(축 기둥처럼 속에 꼬치, 앞에 마개)
B_R, NOTCH, BACK = 0.75, 1.5, 1.8                      # 고무줄 굵기의 반, 꼬리 윗가장자리 홈 깊이, 뒷면 홈 깊이
Z_BF, Z_BB = 16.6 + 0.8, 4.6 + 0.85                    # 꼬리 앞·뒤를 지나는 고무줄 가운데
T_BAND = 1.0                                           # 고무줄 두 겹의 어림 당김 N
# 종
BELL_Y = 86.0                                          # 종 입(아래 끝)
BELL_PTS = [(0.500, 0.900), (0.485, 0.945), (0.450, 1.020), (0.405, 1.110), (0.365, 1.215), (0.338, 1.330), (0.322, 1.450), (0.311, 1.555), (0.298, 1.615),
            (0.255, 1.665), (0.180, 1.703), (0.090, 1.720), (0.000, 1.725)]
BELL_S = 56.0
# 도르래, 줄, 손잡이
RP, ROPE_D = 10.0, 1.5
FL, FLOOR = 12.0, RP - ROPE_D / 2
HX = W[0] - RP                                         # 줄 손잡이 가운데 x
H_Y0, H_Y1, H_HW = 30.0, 52.0, 7.0                     # 손잡이 아래·위(쉴 때), 반 폭
H_HOLE = 47.0
STOP_R = 5.7
STOP_AT = 33.5                                         # 멈춤 기둥이 꼬리에 닿는 곳(바퀴통과 10 넘게 벌어지게)
BORE_W, POST_W = 12.4, 5.8                             # 도르래 구멍과 기둥(줄 두 가닥 힘을 받아 굵게)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 4.0                                             # 받침판 앞면
ZB, ZF = 4.6, 16.6                                     # 움직이는 것(망치, 용수철, 도르래, 손잡이)
Z_C = (ZB + ZF) / 2
Z_POST = 16.9
CAP_Z0, CAP_Z1, CAP_R = 17.0, 22.0, 8.0
SK_AX, SK_BELL, SK_PEG = 25, 20, 10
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


def uv(deg):
    return np.array((math.cos(deg * DEG), math.sin(deg * DEG)))


def at_th(g, th):
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *P)


def world(p, th):
    c, s = math.cos(th * DEG), math.sin(th * DEG)
    return (P[0] + c * p[0] - s * p[1], P[1] + s * p[0] + c * p[1])


# ═════════════════ 움직임 ═════════════════
def tail_end(th):
    return world(tuple(RT * uv(TAIL_REL)), th)


def pull(th):
    """손잡이가 내려간 거리 = 꼬리 끝 줄 구멍이 올라간 거리"""
    return tail_end(th)[1] - tail_end(TH0)[1]


# ═════════════════ 망치와 종 ═════════════════
@lru_cache(None)
def head_local():
    return box(HEAD_A0, -HEAD_H, HEAD_A1, HEAD_H)


@lru_cache(None)
def hammer_outline():
    arm = box(0.0, -HW, HEAD_A0 + 1.0, HW)
    tip = box(HEAD_A1 - 1.0, -TIP_H, TIP_A1, TIP_H)
    tail = LineString([(0.0, 0.0), tuple((RT + 1.0) * uv(TAIL_REL))]).buffer(TAIL_H, 24)
    return unary_union([circ(HUB_R), arm, head_local(), tip, tail])


@lru_cache(None)
def hammer_plan():
    return hammer_outline().difference(unary_union([circ(BORE_P / 2), circ(HOLE_R, tuple(RT * uv(TAIL_REL)), 48)]))


def bell_body(cx):
    right = [(cx + r * BELL_S, BELL_Y + (y - 0.9) * BELL_S) for r, y in BELL_PTS]
    left = [(2 * cx - x, y) for x, y in right[::-1]]
    return Polygon([*right, *left[1:]])


@lru_cache(None)
def bell_cx():
    """닿는 각에서 머리가 종 옆구리에 딱 닿게 하는 종 가운데 x"""
    h = at_th(hammer_outline(), TH1)
    lo, hi = 30.0, 110.0
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if bell_body(m).intersects(h) else (lo, m)
    return hi


def loop_shape():
    top = BELL_Y + 0.825 * BELL_S
    c = (bell_cx(), top + 3.5)
    return circ(6.5, c).difference(circ(3.0, c)), c


@lru_cache(None)
def bell_outline():
    ring, c = loop_shape()
    return unary_union([bell_body(bell_cx()), ring, box(bell_cx() - 4.0, BELL_Y + 52.0, bell_cx() + 4.0, BELL_Y + 55.0)]).difference(circ(3.0, c))


@lru_cache(None)
def bell_plan():
    return bell_outline().difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_BELL]))


def gap_bell(th):
    return at_th(hammer_outline(), th).distance(bell_outline())


# ═════════════════ 도르래, 줄, 손잡이 ═════════════════
def handle_outline(dy=0.0):
    return rounded(HX - H_HW, H_Y0 + dy, HX + H_HW, H_Y1 + dy, 6.0)


@lru_cache(None)
def handle_plan():
    return handle_outline().difference(circ(HOLE_R, (HX, H_HOLE), 48))


def rope_line(th):
    e = tail_end(th)
    arc = [(W[0] + RP * math.cos(a), W[1] + RP * math.sin(a)) for a in np.linspace(0.0, math.pi, 40)]
    return LineString([e, *arc, (HX, H_HOLE - pull(th))])


ROPE_LEN = rope_line(TH0).length


# ═════════════════ 받침틀 윤곽 ═════════════════
@lru_cache(None)
def plate_outline():
    return rounded(-96.0, K.BASE_TOP + 1.0, 112.0, 157.0, 6.0)


def stop_center():
    u = uv(TH0 + TAIL_REL)
    down = np.array((-u[1], u[0]))
    if down[1] > 0:
        down = -down
    c = np.array(P) + STOP_AT * u + (TAIL_H + STOP_R) * down
    return (float(c[0]), float(c[1]))


def peg_holes():
    return [K.hole(h) for h in H_PEG]


def all_holes_xy():
    return [P, W, *(K.hole(h) for h in (H_A, *H_BELL, *H_PEG))]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL)
    m += cyl(POST_R, Z_PL - 0.01, Z_POST, P) + cyl(POST_W, Z_PL - 0.01, Z_POST, W)
    m += cyl(STOP_R, Z_PL - 0.01, ZF, stop_center())
    m += cyl(A_POST_R, Z_PL - 0.01, Z_POST, K.hole(H_A))
    for c in all_holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


@lru_cache(None)
def hammer_local():
    """망치(제 좌표, 축 = 원점). 꼬리 끝 뒷면에 줄이 지나갈 홈"""
    m = K.prism(hammer_plan(), ZB, ZF)
    u = uv(TAIL_REL)
    n = np.array((-u[1], u[0]))
    if world(tuple(n), TH0)[1] - P[1] < 0:
        n = -n
    a, b = RT * u, RT * u + (TAIL_H + 2.0) * n
    at, nb = R_BAND * u, n
    m -= K.prism(box(-1.6, TAIL_H - NOTCH, 1.6, TAIL_H + 3.0), ZB - 1.0, ZF + 1.0).rotate((0, 0, math.degrees(math.atan2(nb[1], nb[0])) - 90.0)).translate((at[0], at[1], 0))          # 고무줄이 걸리는 윗가장자리 홈
    m -= K.prism(box(-1.6, -TAIL_H - 1.0, 1.6, TAIL_H + 3.0), ZB - 1.0, ZB + BACK).rotate((0, 0, math.degrees(math.atan2(nb[1], nb[0])) - 90.0)).translate((at[0], at[1], 0))   # 뒷면 홈
    return m - K.prism(LineString([tuple(a), tuple(b)]).buffer(1.3, 8), ZB - 1.0, ZB + 2.0)


@lru_cache(None)
def bell_solid():
    m = K.prism(bell_plan(), Z_PL, ZF)
    cx = bell_cx()
    for y in (BELL_Y + 7.0, BELL_Y + 42.0):
        band = box(cx - 40, y - 0.8, cx + 40, y + 0.8).intersection(bell_body(cx))
        m -= K.prism(band, ZF - 0.8, ZF + 1.0)
    return m


def revolve(prof, bore, c=(0.0, 0.0)):
    pts = [(0.0, prof[0][1]), *prof, (0.0, prof[-1][1])]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in pts]], mf.FillRule.NonZero)
    m = mf.Manifold.revolve(cs, 128) - cyl(bore / 2, prof[0][1] - 1, prof[-1][1] + 1)
    return m.translate((c[0], c[1], 0))


@lru_cache(None)
def pulley_local():
    d = FL - FLOOR
    return revolve([(FL, ZB), (FL, Z_C - 0.9 - d), (FLOOR, Z_C - 0.9), (FLOOR, Z_C + 0.9), (FL, Z_C + 0.9 + d), (FL, ZF)], BORE_W)


@lru_cache(None)
def handle_local():
    m = K.prism(handle_plan(), ZB, ZF)
    return m - K.prism(LineString([(HX, H_HOLE), (HX, H_Y1 + 2.0)]).buffer(1.3, 8), ZB - 1.0, ZB + 2.0)


@lru_cache(None)
def cap_solid():
    """앞이 막힌 마개(뒷면이 z = 0, 세계에서는 CAP_Z0)"""
    return cyl(CAP_R, 0.0, CAP_Z1 - CAP_Z0) - cyl(K.FIT_D / 2, -1.0, Z_IN - CAP_Z0, n=64)


def rope_band(th):
    return K.prism(rope_line(th).buffer((ROPE_D - 0.08) / 2, 8), Z_C - 0.7, Z_C + 0.7)


def band_pt(th):
    return world(tuple(R_BAND * uv(TAIL_REL)), th)


def tail_up(th):
    """꼬리에 곧은 윗쪽(고무줄이 넘어가는 쪽) 단위 벡터"""
    u = uv(TAIL_REL + th)
    n = np.array((-u[1], u[0]))
    return n if n[1] > 0 else -n


def band_solid(th):
    """두 겹 고무줄(그림과 겹침용): 아래 기둥을 감고, 한 가닥은 꼬리 앞으로, 한 가닥은 꼬리 뒤 홈으로 올라가 윗가장자리를 넘음"""
    c, t, n = np.array(K.hole(H_A)), np.array(band_pt(th)), tail_up(th)
    top = t + (TAIL_H - NOTCH + B_R + 0.05) * n
    low = t - (TAIL_H + 6.0) * n
    r = A_POST_R + B_R + 0.05
    ball = mf.Manifold.sphere(B_R, 16)
    rod = lambda a, b: mf.Manifold.batch_hull([ball.translate(a), ball.translate(b)])          # noqa: E731
    P3 = lambda p, z: (float(p[0]), float(p[1]), float(z))                                   # noqa: E731
    m = K.prism(circ(r + B_R, tuple(c)).difference(circ(r - B_R, tuple(c))), Z_C - B_R, Z_C + B_R)
    for side, z in ((1.0, Z_BF), (-1.0, Z_BB)):
        v = low - c
        ang = math.atan2(v[1], v[0]) - side * math.acos(min(r / math.hypot(*v), 1.0))   # 아래 걸이에서 접선으로 나감
        a = c + r * np.array((math.cos(ang), math.sin(ang)))
        m += rod(P3(a, Z_C), P3(low, z)) + rod(P3(low, z), P3(top, z))
    return m + rod(P3(top, Z_BF), P3(top, Z_BB))


def hammer_at(th):
    return hammer_local().rotate((0, 0, th)).translate((P[0], P[1], 0))


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in all_holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "받침틀": frame_asm(), "종": bell_solid(),
         "망치 축 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_AX), "도르래 축 꼬치": sk(W, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "망치 마개": cap_solid().translate((P[0], P[1], CAP_Z0)), "도르래 마개": cap_solid().translate((W[0], W[1], CAP_Z0))}
    for h in H_BELL:
        d[f"종 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_BELL)
    d["걸이 꼬치"] = sk(K.hole(H_A), -K.BOARD_T, -K.BOARD_T + SK_AX)
    d["걸이 마개"] = cap_solid().translate((*K.hole(H_A), CAP_Z0))
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(th):
    return {"망치": hammer_at(th), "고무줄": band_solid(th), "도르래": pulley_local().translate((W[0], W[1], 0)),
            "손잡이": handle_local().translate((0, -pull(th), 0)), "줄": rope_band(th)}


POSES = [float(v) for v in np.linspace(TH1, TH0, 25)]
ASM = TH0


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="420-frame.stl", label="받침틀(넓은 판 + 축 기둥 둘, 멈춤 기둥, 고무줄 걸이 기둥, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 나무색"),
    dict(file="420-hammer.stl", label="망치(머리, 자루, 줄 꼬리 한 몸)", count=1, make=lambda: flat_make(hammer_local().rotate((180, 0, 0))),
         pose="평평한 앞면을 바닥에 놓고 뽑아요(뒷면의 줄 홈이 위로). 벽 4겹, 짙은 회색"),
    dict(file="420-bell.stl", label="종(납작한 종 모양 + 고리)", count=1, make=lambda: flat_make(bell_solid()), pose="평평한 뒷면을 바닥에 놓고 뽑아요. 황금색"),
    dict(file="420-pulley.stl", label="도르래(홈 바퀴)", count=1, make=lambda: flat_make(pulley_local()), pose="평평한 면을 바닥에 놓고 뽑아요. 벽 4겹"),
    dict(file="420-handle.stl", label="줄 손잡이", count=1, make=lambda: flat_make(handle_local().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 뽑아요"),
    dict(file="420-cap.stl", label="마개", count=3, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=3, use="망치 축, 도르래 축, 고무줄 아래 걸이(받침틀 기둥 속)", at=[H_P, H_W, H_A]),
    dict(len=SK_BELL, count=2, use="종을 받침틀에", at=list(H_BELL)),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
CORD_CM = int(math.ceil((ROPE_LEN + 110.0) / 50.0) * 5)
BUY = [("고무줄(지름 40 mm 안팎의 노란 고무줄)", "1개"), ("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 무게와 힘 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 g, x, y)"""
    b = m.bounding_box()
    tot = mx = my = 0.0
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
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
    return tot, mx / tot, my / tot


@lru_cache(None)
def weights():
    hm, hx, hy = mass_props(hammer_local())
    return dict(hm=hm, hx=hx, hy=hy, hd=mass_props(handle_local())[0], hm_full=mass_props(hammer_local(), True)[0])


def forces(th, mu, T=T_BAND, full=False):
    """(고무줄이 머리를 들어 올리는 돌림힘, 무게가 종 쪽으로 돌리는 돌림힘, 마찰 돌림힘) N mm"""
    w = weights()
    m = w["hm_full"] if full else w["hm"]
    cg = world((w["hx"], w["hy"]), th)
    H = w["hd"] * G9
    grav = m * G9 * (cg[0] - P[0]) - H * (tail_end(th)[0] - P[0])
    a, b = np.array(K.hole(H_A)), np.array(band_pt(th))
    u = (a - b) / np.linalg.norm(a - b)
    r = b - np.array(P)
    band = T * float(r[0] * u[1] - r[1] * u[0])
    pivot = T + m * G9 + H
    fric = mu * pivot * BORE_P / 2 + mu * H * (BORE_W / 2) * abs(tail_end(th)[0] - P[0]) / RP
    return band, grav, fric


def rope_need(th, mu=0.5, T=T_BAND):
    """줄 손잡이를 당기는 힘 N"""
    s, g, f = forces(th, mu, T)
    return max(s - g + f, 0.0) / abs(tail_end(th)[0] - P[0])


def band_min(mu=0.5):
    """고무줄이 망치를 들어 올리는 데 드는 가장 작은 당김 N"""
    lo, hi = 0.0, 5.0
    for _ in range(30):
        m = (lo + hi) / 2
        ok = all(v[0] > v[1] + v[2] for v in (forces(th, mu, m) for th in (TH0, TH1)))
        lo, hi = (lo, m) if ok else (m, hi)
    return hi


def zin(h, b):
    """눕혀 뽑는 판의 판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def stop_force():
    """머리를 위로 한 손으로 밀 때 꼬리 밑 멈춤 기둥이 받는 힘"""
    return X.HOLD * HEAD_A1 / STOP_AT


def stress_rows():
    H, b, Fs = X.HOLD, ZF - ZB, stop_force()
    hz = Z_C - Z_PL
    kept = 2 * TAIL_H - NOTCH
    deep = b - BACK
    znotch = (deep * kept ** 3 - max(deep - 2 * X.SKIN, 0.0) * (kept - 2 * X.WALL) ** 3) / (6 * kept)
    return [("고무줄 걸이 기둥 뿌리(마개를 옆으로 50 뉴턴)", X.post_stress(H * (CAP_Z1 - Z_PL), A_POST_R, K.FIT_D / 2), X.LIM_X),
            ("꼬리의 고무줄 홈 자리(머리를 50 뉴턴으로 들어 올릴 때)", Fs * (STOP_AT - R_BAND) / znotch, X.LIM_P),
            ("자루(머리를 50 뉴턴으로 들어 올릴 때 바퀴통 자리)", H * (HEAD_A1 - HUB_R) / zin(2 * HW, b), X.LIM_P),
            ("꼬리(같은 힘, 바퀴통에서 멈춤 기둥까지)", Fs * (STOP_AT - HUB_R) / zin(2 * TAIL_H, b), X.LIM_P),
            ("자루(머리를 종에 대고 자루 가운데를 50 뉴턴)", H * 24.0 / zin(2 * HW, b), X.LIM_P),
            ("꼬리(줄 손잡이를 50 뉴턴으로 당길 때)", H * (RT - HUB_R) / zin(2 * TAIL_H, b), X.LIM_P),
            ("줄 구멍 둘레", X.KT_HOLE * H / ((2 * TAIL_H - 2 * HOLE_R) * (b - 2.0)), X.LIM_P),
            ("망치 축 기둥 뿌리(멈춤에 걸린 힘에서 손 힘을 뺀 것)", X.post_stress((Fs - H) * hz, POST_R, K.FIT_D / 2), X.LIM_X),
            ("망치 축 기둥 뿌리(바퀴통을 옆으로 50 뉴턴)", X.post_stress(H * hz, POST_R, K.FIT_D / 2), X.LIM_X),
            ("도르래 축 기둥 뿌리(도르래를 옆으로, 또는 줄 두 가닥 50 뉴턴씩)", X.post_stress(2 * H * hz, POST_W, K.FIT_D / 2), X.LIM_X),
            ("멈춤 기둥 뿌리", X.post_stress(Fs * hz, STOP_R), X.LIM_X),
            ("종 꼬치(종을 옆으로 50 뉴턴, 꼬치 둘이 나눔)", 32 * (H / 2) * (Z_C - Z_PL) / (math.pi * K.SKEWER_D ** 3), X.LIM_SK)]


def anchors():
    pegs = peg_holes()
    cx = bell_cx()
    head = [(*world((HEAD_A1, y), th), ZF) for th in (TH0, TH1) for y in (-HEAD_H, HEAD_H)]
    return X.anchor_pull(plate_outline(), pegs, {"망치 머리": head, "종 고리": [(cx, BELL_Y + 60.0, ZF)],
                                                 "도르래 마개": [(W[0], W[1], CAP_Z1)], "망치 마개": [(P[0], P[1], CAP_Z1)], "고무줄 걸이": [(*K.hole(H_A), CAP_Z1)]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 틀 꼬치, 뿌리 턱은 끝이 판 앞면에서 안 나와 판과 한 덩어리"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    d = {"망치 머리": ("H", fat(unary_union([head_local(), box(HEAD_A1 - 1.0, -TIP_H, TIP_A1, TIP_H)])), ZF),
         "망치 자루": ("H", fat(unary_union([circ(HUB_R), box(0.0, -HW, HEAD_A0 + 1.0, HW)])), ZF),
         "망치 꼬리": ("H", fat(LineString([(0.0, 0.0), tuple((RT + 1.0) * uv(TAIL_REL))]).buffer(TAIL_H, 24)), ZF)}
    d.update({"아래 걸이 기둥": ("fix", fat(circ(A_POST_R, K.hole(H_A))), Z_POST),
              "아래 걸이 마개": ("fix", fat(circ(CAP_R, K.hole(H_A))), CAP_Z1),
              "종": ("fix", fat(bell_outline()), ZF),
              "멈춤 기둥": ("fix", fat(circ(STOP_R, stop_center())), ZF),
              "도르래": ("fix", fat(circ(FL, W)), ZF),
              "망치 마개": ("fix", fat(circ(CAP_R, P)), CAP_Z1),
              "도르래 마개": ("fix", fat(circ(CAP_R, W)), CAP_Z1),
              "손잡이": ("G", fat(handle_outline()), ZF),
              "바닥판": ("fix", fat(box(-120.0, -10.0, 120.0, K.BASE_TOP)), 45.0),
              "뒤판과 받침판": ("fix", fat(unary_union([plate_outline(), box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])])), Z_PL)})
    return d


def swing_path():
    def fn(th, e):
        return {"H": (th, P), "G": (0.0, (0.0, -pull(th)))}
    return X.Path("망치를 쉼에서 종까지", fn, TH0, TH1, "swing", same="망치 각은 줄 길이와 종에 닿는 자리로 정해지고 둘레 오차로 바뀌는 것은 0.3 mm 라 같은 길로 봄")


def plays():
    g = (BORE_P - 2 * POST_R) / 2
    return {"H": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def finger_solids(path, th, e):
    m = movers(th)
    return [*statics().values(), m["망치"], m["도르래"], m["손잡이"]]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [swing_path()], plays=plays(), no_play={"G": "끈에 매달려 흔들림"},
                   rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def head_(th):
        return [np.array((*world((x, y), th), ZF + 0.05)) for x in (43.0, 48.0, 53.0) for y in (-7.0, 0.0, 7.0)]

    def leaf_(th):
        a, b = np.array(K.hole(H_A)), np.array(band_pt(th))
        low = b - (TAIL_H + 6.0) * tail_up(th)
        top = b + (TAIL_H - NOTCH) * tail_up(th)
        return [np.array((*(low + t * (top - low)), Z_BF + B_R + 0.05)) for t in np.linspace(0.0, 1.0, 12)]

    def bell_(th):
        cx = bell_cx()
        return [np.array((cx + dx, BELL_Y + dy, ZF + 0.05)) for dx in (-18.0, 0.0, 18.0) for dy in (3.0, 14.0, 26.0)]

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n not in ("뒤판", "줄")]
    s = 66.0
    eye = X.model_eye((0.15, 1.35, 5.0), (0.1, 1.2, 0.28), (10.0, 85.0, Z_C), s)
    return X.seen({"망치 머리": head_, "고무줄": leaf_, "종": bell_}, solids, [float(v) for v in np.linspace(TH1, TH0, 4)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    cx = bell_cx()
    loop_c = loop_shape()[1]
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 받침틀과 움직이는 것은 뒤판 안이고 바닥판 윗면보다 위",
             all(K.name_of(*K.hole(h)) == h for h in (H_P, H_W, H_A, *H_BELL, *H_PEG))
             and all(plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in all_holes_xy())
             and all(bell_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_BELL)
             and plate_outline().bounds[3] <= K.BOARD_Y[1] and plate_outline().bounds[1] >= K.BASE_TOP
             and H_Y0 - pull(TH1) >= K.BASE_TOP + 3.0 and K.hole(H_A)[1] - A_POST_R >= K.BASE_TOP + 1.0
             and loop_c[1] + 6.5 < plate_outline().bounds[3],
             f"망치 축 {H_P}, 도르래 {H_W}, 종 {', '.join(H_BELL)}(종 가운데 {cx:.1f}), 고무줄 걸이 {H_A}, 틀 {', '.join(H_PEG)}. 손잡이가 가장 내려가면 아래 끝 {H_Y0 - pull(TH1):.1f}(바닥판 윗면 {K.BASE_TOP:g}), 고무줄 걸이 기둥 아래 끝 {K.hole(H_A)[1] - A_POST_R:.1f}")
    gaps = [gap_bell(float(th)) for th in np.linspace(TH0, TH1, 60)]
    lens = [rope_line(float(th)).length for th in np.linspace(TH0, TH1, 20)]
    rows.add("요점: 줄 손잡이를 당기면 망치가 돌아 머리가 종 자락에 닿고, 놓으면 고무줄이 들어 올려 떨어짐(닿기 전에는 안 닿음)",
             gaps[-1] < 0.05 and min(gaps[:-1]) > 0 and gaps[0] > 16.0 and pull(TH1) > 10.0 and max(lens) - min(lens) < 0.8,
             f"망치 각 {TH0:.1f}에서 {TH1:.1f}도({TH0 - TH1:.1f}도), 손잡이 {pull(TH1):.1f} mm 내려감(줄 길이 {ROPE_LEN:.0f}에서 벗어남 {max(lens) - min(lens):.2f}). 머리와 종의 틈: 쉴 때 {gaps[0]:.1f}, 닿을 때 {gaps[-1]:.2f}")
    weak = {th: forces(th, 0.5, T=0.5) for th in (TH0, TH1)}
    full = {th: forces(th, 0.5, full=True) for th in (TH0, TH1)}
    nom = {th: forces(th, 0.5) for th in (TH0, TH1)}
    nom0 = {th: forces(th, 0.0) for th in (TH0, TH1)}
    tmin = band_min()
    lens = [math.dist(K.hole(H_A), band_pt(th)) for th in (TH0, TH1)]
    ok_sp = all(v[0] > v[1] + v[2] for v in nom.values()) and all(v[0] > v[1] + v[2] for v in weak.values()) and all(v[0] > v[1] + v[2] for v in full.values()) and all(v[1] > 0 for v in nom0.values()) and tmin <= 0.4
    rows.add("고무줄이 실제로 머리를 들어 올림: 마찰 0.5 여도 무게보다 세고(쉴 때 멈춤에 눌러 놓음), 고무줄이 없으면 망치는 무게로 종에 기댐", ok_sp,
             f"고무줄이 {tmin:.2f} 뉴턴만 당겨도 들림(두 겹 고무줄은 보통 1 뉴턴 안팎, 실제 고무줄은 재지 않았음). 걸이 사이 {lens[0]:.1f}에서 칠 때 {lens[1]:.1f} mm 로 늘어남. 망치 {weights()['hm']:.1f} g, 손잡이 {weights()['hd']:.1f} g. "
             + ", ".join(f"{'쉴 때' if th == TH0 else '칠 때'} 고무줄 1 뉴턴이면 {v[0]:.1f}, 무게 {v[1]:.1f}, 마찰 {v[2]:.1f} 뉴턴 mm" for th, v in nom.items())
             + f". 망치를 속까지 채워 뽑아도 {full[TH0][0]:.1f} 대 무게 {full[TH0][1]:.1f}")
    need = max(rope_need(float(th), T=3.0) for th in np.linspace(TH0, TH1, 10))
    rows.add("손 힘: 센 고무줄(3 뉴턴)이어도 줄 손잡이를 당기는 힘이 6.67 뉴턴 아래", need <= X.HAND_LIM, f"마찰 0.5 에서 가장 큰 힘 {need:.2f} 뉴턴, 손잡이는 {pull(TH1):.1f} mm 당김")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 망치(머리, 자루, 꼬리), 종, 멈춤 기둥, 고무줄 걸이 기둥, 도르래, 마개, 손잡이, 바닥판, 판(끈과 고무줄은 다음 줄)")
    rows.add(f"끈이 도르래를 무는 자리: 손 10 뉴턴 당김이면 손가락에 {X.PINCH_LIM:.1f} 뉴턴 아래(끈 두 가닥을 다 더한 윗값)", 2 * X.HAND_N <= X.PINCH_LIM,
             "끈의 당김은 손이 당기는 힘을 넘지 않아, 도르래와 끈 사이에 낀 손가락이 받는 힘은 두 가닥을 더해도 20 뉴턴 이하(끈은 휘어서 굳은 몸으로 셈하지 않음). 고무줄은 늘어나며 비켜서, 고무줄 자리에 낀 손가락이 받는 힘은 고무줄 당김 "
             f"몇 뉴턴(센 것 3 뉴턴의 두 가닥이면 6 뉴턴) 둘레")
    rows.stress(stress_rows(), note=f"잡고 누르거나 미는 힘은 모두 50 뉴턴. 앞에서 누르는 힘은 움직이는 것 뒤 0.6 mm 의 받침판이 받음")
    rows.pegs(anchors(), len(H_PEG))
    v, who, n = X.overlap(statics(), lambda th: {k: m for k, m in movers(th).items() if k != "줄"}, POSES)
    v2, who2, _ = X.overlap({k: m for k, m in statics().items()}, lambda th: {"줄": movers(th)["줄"]}, POSES)
    rows.add("실제 입체끼리 겹침 0(쉼에서 종까지 25자세, 늘어난 고무줄 포함, 끈은 고정 부품과)", v <= X.TOL_V and v2 <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈 {v2:.4f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    stop = {"망치 앞": X.first_stop(m["망치"], [S0["망치 마개"]], (0, 0, 1)), "망치 뒤": X.first_stop(m["망치"], [S0["받침틀"]], (0, 0, -1)),
            "도르래 앞": X.first_stop(m["도르래"], [S0["도르래 마개"]], (0, 0, 1)), "도르래 뒤": X.first_stop(m["도르래"], [S0["받침틀"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침판이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.7 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개와 종은 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S0["받침틀"], z, 40), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 40) for h in H_PEG),
             ("종", S0["종"], z, 40), *((f"종 꼬치 {h}", S0[f"종 꼬치 {h}"], z, 40) for h in H_BELL),
             ("걸이 꼬치", S0["걸이 꼬치"], z, 45),
             ("망치 축 꼬치", S0["망치 축 꼬치"], z, 45), ("도르래 축 꼬치", S0["도르래 축 꼬치"], z, 45),
             ("망치", m["망치"], z, 40), ("망치 마개", S0["망치 마개"], z, 20), ("도르래", m["도르래"], z, 40), ("도르래 마개", S0["도르래 마개"], z, 20), ("손잡이", m["손잡이"], z, 30),
             ("걸이 마개", S0["걸이 마개"], z, 20)]
    od = X.assembly([S0["뒤판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(끈과 고무줄은 손으로 걺)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and CAP_Z0 + 2.0 <= -K.BOARD_T + SK_AX <= Z_IN <= CAP_Z1 - 0.6
              and -K.BOARD_T + SK_BELL <= ZF and -K.BOARD_T + SK_PEG <= Z_PL)
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 나머지는 앞으로 안 튀어나옴", ok_len, f"{CUT_TXT}. 축 {-K.BOARD_T + SK_AX:g}, 종 {-K.BOARD_T + SK_BELL:g}, 틀 {-K.BOARD_T + SK_PEG:g}(앞 끝 z)")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_P, H_W, H_A, *H_BELL, *H_PEG} and f"{CORD_CM} cm" in " ".join(T)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="줄 손잡이를 아래로 당기면 줄이 높은 도르래를 넘어 망치의 꼬리를 위로 끌어 올려요. 망치는 축 둘레로 돌아 머리가 종의 아랫자락을 쳐요. "
              "손을 놓으면 늘어났던 고무줄이 꼬리를 아래로 당겨서 망치 머리를 곧바로 들어 올려 종에서 떼어 놓아요. 망치가 종에 붙어 있으면 종의 떨림(울림)을 막아 버리기 때문이에요. "
              "고무줄이 없으면 망치는 제 무게로 종에 기대 있게 돼요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈 {CORD_CM} cm와 고무줄 1개도 준비해요.",
        f"받침틀을 뒤판에 대요. {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"종을 받침틀에 대고 {SK_BELL} mm 꼬치 2개를 {', '.join(H_BELL)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 3개를 {H_P}, {H_W}, {H_A} 구멍의 기둥 속에 뒤판 뒷면까지 꽂아요.",
        f"먼저 고무줄을 한 번 꼬아 겹쳐 두 겹 고리를 만들고 망치 꼬리 윗가장자리의 홈에 걸쳐요(한 가닥은 앞, 한 가닥은 뒷면 홈). 그대로 망치의 큰 구멍을 {H_P} 기둥에 끼우고 마개를 눌러 끼워요. 꼬리는 둥근 멈춤 기둥 위에 와요.",
        "도르래를 위쪽 기둥에 끼우고 마개를 눌러 끼워요.",
        f"끈 {CORD_CM} cm의 한 끝을 망치 꼬리 끝 구멍에 꿰어 묶고(뒷면 홈에 끈이 들어가요), 도르래 홈을 위로 넘겨 왼쪽으로 내려 손잡이 구멍에 꿰어 묶어요. 손잡이가 그림 높이에 오게 길이를 맞추고 남는 끈은 잘라요.",
        "늘어진 고무줄의 아래 고리를 늘여 아래 기둥에 씌우고, 마개를 눌러 끼워요. 고무줄이 꼬리 홈에 그대로 있는지 살펴봐요.",
        "손잡이를 아래로 당겼다 놓아 보세요. 망치가 종을 치고, 놓자마자 떨어지는지 살펴보세요.",
    ],
    ask=["손잡이를 놓으면 망치는 왜 종에서 떨어질까요? 고무줄을 빼면 어떻게 될까요?",
         "망치가 종에 붙은 채로 있으면 종소리는 어떻게 될까요? 손가락으로 쇠그릇을 잡고 두드려 견주어 보세요.",
         "도르래가 없다면 손잡이를 어느 쪽으로 당겨야 할까요?"],
    simplify=[
        "책과 3D 모델은 망치 밑의 휜 판 용수철이 망치를 들어 올리지만, 여기서는 망치 꼬리 밑에 건 고무줄이 꼬리를 당겨 머리를 들어 올려요. 얇게 뽑은 용수철은 세게 누르면 부러지고, 막아 주는 받침을 달면 손가락이 끼기 때문이에요.",
        "종은 3D 모델처럼 둥근 통이 아니라 납작한 종 모양이고, 고리에 매달지 않고 꼬치로 붙였어요. 그래서 진짜 종처럼 소리가 길게 울리지는 않아요.",
        "망치 머리는 원통 대신 네모난 덩어리예요. 울림 물결은 넣지 않았어요.",
        "쉴 때 망치와 종의 틈, 줄 손잡이 당기는 거리는 3D 모델보다 조금 커요(손잡이 12 mm 남짓).",
        "도르래 받침 막대와 종 걸이 틀 대신 넓은 받침판의 기둥을 썼고, 손가락이 끼지 않게 받침판을 뒤에 깔았어요. 망치는 꼬리 밑의 둥근 기둥에서 멈춰요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움 15퍼센트면 돼요. 고무줄은 오래 걸어 두면 늘어지니 다 놀면 빼 두세요. "
         "줄 손잡이는 살살 당겨요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "망치": ("#6b7480", "#2f3740"), "고무줄": ("#f7c93a", "#9a7400"), "종": ("#d8a84a", "#7a5410"),
       "바퀴": ("#7fb2dd", "#1f4a7a"), "손잡이": ("#d9a066", "#7a4a1a"), "마개": ("#cbd5e1", "#475569"), "받침": ("#cdb78f", "#8a7048")}
ROPE_COL = "#7a5a2a"


def front(th):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in all_holes_xy()])
    return {"틀": plate_outline().difference(holes), "받침": unary_union([circ(STOP_R, stop_center()), circ(A_POST_R, K.hole(H_A))]),
            "고무줄": K.D.man_plan(band_solid(th)), "고리": circ(CAP_R, K.hole(H_A)), "종": bell_plan(), "망치": at_th(hammer_plan(), th),
            "바퀴": circ(FL, W).difference(circ(BORE_W / 2, W)), "손잡이": affinity.translate(handle_plan(), 0, -pull(th)),
            "끈": rope_line(th).buffer(1.0, 8), "마개P": circ(CAP_R, P), "마개W": circ(CAP_R, W)}


def draw_assembly():
    f = K.Fig(1560, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "줄 손잡이를 당기면 망치가 종을 치고, 놓으면 노란 고무줄이 꼬리를 당겨 망치 머리를 들어 올려요", "s", "start", px=True)
    s = 4.2
    f.at(560, 890, s)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    f.path(front(TH1)["망치"], "none", "#2f3740", 0.8, 0.6)
    for k_ in ("받침", "종", "망치", "바퀴", "손잡이"):
        f.path(g[k_], *COL[k_], 1.0, 0.95)
    f.path(g["끈"], ROPE_COL, ROPE_COL, 0.4, 1.0)
    f.path(g["고무줄"], *COL["고무줄"], 0.8, 1.0)
    for k_ in ("마개P", "마개W", "고리"):
        f.path(g[k_], *COL["마개"], 1.0, 0.9)
    for h in (*H_PEG, *H_BELL):
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    cx = bell_cx()
    f.label(*world((48.0, 3.0), TH0), -112, 172, "망치 머리", "end")
    f.label(cx + 10, BELL_Y + 30, 135, 150, "종", "start")
    bm = (np.array(K.hole(H_A)) + np.array(band_pt(TH0))) / 2
    f.label(float(bm[0]) + 3, float(bm[1]), 135, 45, "고무줄", "start")
    f.label(K.hole(H_A)[0], K.hole(H_A)[1], 135, 20, f"아래 걸이({H_A})", "start")
    f.label(W[0], W[1] + FL, -112, 150, f"도르래({H_W})", "end")
    f.label(HX, 90.0, -112, 95, "당기는 줄", "end")
    f.label(HX - 3, 35.0, -112, 40, "줄 손잡이", "end")
    f.label(P[0] + 2, P[1] - 4, -112, 70, f"망치 축({H_P})", "end")
    f.label(*stop_center(), -112, 118, "멈춤 기둥", "end")
    f.text(1150, 120, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 7.0, 1180, 210
    fx = lambda z: x0 + (z + 6) * k                                                             # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 44), (0, Z_PL, "받침판", 48), (ZB, ZF, "망치·종·고무줄", 36), (CAP_Z0, CAP_Z1, "마개", 20))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD_CM} cm", "흐린 선은 종을 칠 때의 망치")):
        f.text(1150, 340 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1800, 1200)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (420, 390, 3.0), "bell": (1050, 330, 3.0), "hammer": (1500, 330, 3.6),
          "pulley": (400, 850, 4.6), "handle": (700, 850, 4.6), "cap": (1000, 850, 4.6)}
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
    K.notes(g, 1120, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"마개만 3개, 나머지는 하나씩 뽑아요. 더 살 것: 끈 {CORD_CM} cm, 고무줄 1개."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    fr, bell, ham, wh, rope, hd, base, band = q["틀"], q["종"], q["망치"], q["바퀴"], q["끈"], q["손잡이"], q["받침"], unary_union([q["고무줄"], q["고리"]])
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[fr, base], sk=H_PEG),
        dict(cap=T[2], old=[fr, base], new=[bell], sk=H_BELL, sk_old=H_PEG),
        dict(cap=T[3], old=[fr, base, bell], sk=[H_P, H_W, H_A]),
        dict(cap=T[4], old=[fr, base, bell], new=[ham, q["마개P"], band]),
        dict(cap=T[5], old=[fr, base, bell, ham, band], new=[wh, q["마개W"]]),
        dict(cap=T[6], old=[fr, base, bell, ham, wh, band], new=[rope, hd]),
        dict(cap=T[7], old=[fr, base, bell, ham, wh, rope, hd, band], new=[circ(CAP_R, K.hole(H_A))]),
        dict(cap=T[8], old=[fr, base, bell, ham, wh, rope, hd, band], arrows=[(HX - 14, 45, HX - 14, 28)], spin=[(P[0], P[1], 34, 55, 25)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=24, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[pr("bell", S_["종"]), *(sk_(SK_BELL, h, S_[f"종 꼬치 {h}"]) for h in H_BELL)]),
        dict(text=T[3], add=[sk_(SK_AX, H_P, S_["망치 축 꼬치"]), sk_(SK_AX, H_W, S_["도르래 축 꼬치"]), sk_(SK_AX, H_A, S_["걸이 꼬치"])]),
        dict(text=T[4], add=[dict(kind="buy", label="고무줄 1개", solid=m["고무줄"]), pr("hammer", m["망치"]), pr("cap", S_["망치 마개"])]),
        dict(text=T[5], add=[pr("pulley", m["도르래"]), pr("cap", S_["도르래 마개"])]),
        dict(text=T[6], add=[pr("handle", m["손잡이"]), dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=m["줄"])]),
        dict(text=T[7], add=[pr("cap", S_["걸이 마개"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
