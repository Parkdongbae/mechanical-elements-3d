# 457 두레박 우물 지레 — 출력만으로 만들기
# 받침 기둥 위의 긴 막대(지레)가 시소처럼 기울어요. 긴 끝에는 끈으로 두레박을, 짧은 끝에는 평형추를 달아요.
# 평형추를 끼웠다 뺐다 하면서, 물(출력한 물 추)이 든 두레박을 올리는 손 힘이 얼마나 달라지는지 견줘요.
# 원본: src/mm507/models/m457.ts, 설계표 docs/mm507-sheets/457.md. 원본과 다른 것은 GUIDE["simplify"].
# 끼임을 피하는 짜임: 받침 기둥과 우물은 뒤의 본에 새긴 금이라 지레와 맞물리는 모서리가 없고, 지레 축과 멈춤은 본과 한 몸인 굵은 기둥이에요.
# 멈춤은 지레의 둥근 홈 속 기둥이라 지레 바깥에 끼는 자리가 생기지 않아요.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 막대 각 al(도, 긴 끝이 수평보다 올라간 각) 하나로 정해짐.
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

NO = 457
NAME = "두레박 우물 지레"
MODEL = "m457"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 자리 ═════════════════
H_P = "N12"                                             # 지레 축
P = K.hole(H_P)                                         # (30, 130)
H_PEG = ["A5", "A8", "A15", "F15", "K1", "K15", "U1", "U8", "U15"]     # 본을 붙드는 꼬치
A0, A1 = -18.0, 20.0                                    # 막대 각의 두 끝
AMID = (A0 + A1) / 2
L_LONG, R_CW = 110.0, 60.0                              # 긴 끝(줄 핀)까지, 평형추 가운데까지
R_STOP = 46.0                                           # 멈춤 기둥까지(긴 끝 쪽)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
PAN_T, GROOVE = 4.0, 0.8
Z0, Z1 = 4.6, 15.6                                      # 지레
POST_R, BORE = 5.6, 12.0                                # 축 기둥, 지레의 큰 구멍
STOP_R, STOP_A = 5.0, 3.0                               # 멈춤 기둥: 반지름, 홈을 따라 늘인 반 길이(길쭉해서 안 부러짐)
SLOT_W = 10.8                                           # 멈춤 홈 폭(가는 손가락이 겨우 드는 폭)
POST_TOP = Z1 + 0.5
CAP_Z0, CAP_Z1, CAP_R = Z1 + 0.6, Z1 + 5.6, 8.0
SK_AX, SK_PIN, SK_PEG = 25, 20, 10
AX_END = -K.BOARD_T + SK_AX                             # 19
PIN_SINK = Z0 + 1.5
Z_PIN = (PIN_SINK, PIN_SINK + SK_PIN)                   # 6.1 ~ 26.1
ZPR = (20.2, 22.2)                                      # 줄 핀의 고리
CWP_R, CW_R, CW_HOLE, CW_T = 6.0, 22.0, 12.6, 20.0      # 평형추 기둥, 평형추 원판
CW_Z0 = Z1 + 0.4
CW_Z1 = CW_Z0 + CW_T
BK_R, BK_IR, BK_H, BK_FLOOR = 13.0, 10.6, 36.0, 2.0     # 두레박
BK_Z = 18.0                                             # 두레박 가운데의 앞뒤
LOAD_R, LOAD_H, KNOB_R, KNOB_H = 10.2, 24.0, 4.0, 12.0   # 물 추
RIM_DROP = 33.0                                         # 줄 핀에서 두레박 테까지
SLIT_W, SLIT_D = 2.0, 8.0
ROPE_D = 1.5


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
    return (math.cos(deg * DEG), math.sin(deg * DEG))


# ═════════════════ 움직임 ═════════════════
def world(p, al):
    """지레 제 좌표(원점 = 축, +x = 긴 끝) → 세계. 긴 끝이 왼쪽이고 al 만큼 올라감"""
    a = 180.0 - al
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (P[0] + c * p[0] - s * p[1], P[1] + s * p[0] + c * p[1])


def at_al(g, al):
    return affinity.translate(affinity.rotate(g, 180.0 - al, origin=(0, 0)), *P)


def pin_xy(al):
    return world((L_LONG, 0.0), al)


def bk_bottom(al):
    x, y = pin_xy(al)
    return (x, y - RIM_DROP - BK_H)


STOP = (P[0] + R_STOP * uv(180.0 - AMID)[0], P[1] + R_STOP * uv(180.0 - AMID)[1])      # 멈춤 기둥 가운데
# 지레 제 좌표에서 멈춤 기둥은 각 (멈춤의 세계 각 - 180 + al) 에 보임. 세계 각 = 180 - AMID 이므로 al - AMID
STOP_D = math.degrees(STOP_A / R_STOP)                  # 멈춤 기둥 길이의 반(각)
S_HALF = (A1 - A0) / 2 + STOP_D - math.degrees((SLOT_W / 2 - STOP_R) / R_STOP)


# ═════════════════ 평면 윤곽 ═════════════════
def slot_plan():
    # 지레의 제 좌표는 뒤집혀 있지 않고 180 - al 돌아감: 세계 각 180 - AMID 인 점은 제 좌표 각 al - AMID
    pts = [(R_STOP * uv(t)[0], R_STOP * uv(t)[1]) for t in np.linspace(-S_HALF, S_HALF, 33)]
    return LineString(pts).buffer(SLOT_W / 2, 32)


@lru_cache(None)
def pole_outline():
    long_arm = Polygon([(0.0, -10.0), (L_LONG, -6.0), (L_LONG, 6.0), (0.0, 10.0)])
    short_arm = box(-R_CW, -9.0, 0.0, 9.0)
    fan = slot_plan().buffer(4.5, 32).convex_hull
    root = unary_union([circ(12.0), fan, box(0.0, -9.0, R_STOP, 9.0)]).convex_hull
    return unary_union([long_arm, short_arm, root, circ(6.0, (L_LONG, 0.0)), circ(9.0, (-R_CW, 0.0))])


@lru_cache(None)
def pole_plan():
    return pole_outline().difference(unary_union([circ(BORE / 2), slot_plan(), K.fit_hole(L_LONG, 0.0)]))


@lru_cache(None)
def panel_outline():
    return rounded(-112.0, K.BASE_TOP + 1.0, 114.0, 172.0, 6.0)


@lru_cache(None)
def stop_outline():
    """멈춤 기둥(홈의 둥근 길을 따라 길쭉함)"""
    pts = [(P[0] + R_STOP * uv(180.0 - AMID + t)[0], P[1] + R_STOP * uv(180.0 - AMID + t)[1]) for t in np.linspace(-STOP_D, STOP_D, 9)]
    return LineString(pts).buffer(STOP_R, 32)


def panel_holes():
    return [P, *(K.hole(h) for h in H_PEG)]


def panel_plan():
    return panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()]))


WX = -77.0                                              # 우물 가운데


@lru_cache(None)
def engraving():
    ln = lambda pts, w=1.6: LineString(pts).buffer(w / 2, 4)        # noqa: E731
    well = [ln([(WX - 24, 13), (WX - 24, 56), (WX - 17, 56), (WX - 17, 18), (WX + 17, 18), (WX + 17, 56), (WX + 24, 56), (WX + 24, 13)])]
    well += [ln([(WX + sx * 17, y), (WX + sx * 24, y)], 1.2) for sx in (-1, 1) for y in (22, 34, 46)]
    water = [ln([(x, 42 + 1.2 * math.sin((x - WX) / 8.0 * 2 * math.pi)) for x in np.arange(WX - 13, WX + 13.1, 1.0)], 1.4),
             ln([(x, 30 + 1.2 * math.sin((x - WX) / 8.0 * 2 * math.pi)) for x in np.arange(WX - 11, WX + 11.1, 1.0)], 1.4)]
    px, py = P
    post = [ln([(px - 8, 13), (px - 6, 92), (px - 16, 116), (px - 10, 144), (px - 6, 142), (px - 9, 120), (px, 108),
                (px + 9, 120), (px + 6, 142), (px + 10, 144), (px + 16, 116), (px + 6, 92), (px + 8, 13)])]
    post += [ln([(px - 2, 20), (px - 1, 80)], 1.0), ln([(px + 3, 40), (px + 2, 98)], 1.0)]
    ground = [ln([(-108, 13.0), (110, 13.0)], 1.4)]
    g = unary_union([*well, *water, *post, *ground])
    keep = unary_union([circ(CAP_R, P), stop_outline().buffer(1.5), *(circ(5.0, K.hole(h)) for h in H_PEG)])
    return g.difference(keep).intersection(panel_outline().buffer(-2.2))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN_T) - K.prism(engraving(), PAN_T - GROOVE, PAN_T + 1.0)
    m += cyl(POST_R, PAN_T - 0.01, POST_TOP, P) + K.prism(stop_outline(), PAN_T - 0.01, Z1)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def pole_local():
    """지레(제 좌표): 판 + 평형추를 끼우는 기둥(한 몸)"""
    m = K.prism(pole_outline().difference(unary_union([circ(BORE / 2), slot_plan()])), Z0, Z1)
    m -= K.prism(K.fit_hole(L_LONG, 0.0), PIN_SINK, Z1 + 1.0)
    return m + cyl(CWP_R, Z1 - 0.01, CW_Z1, (-R_CW, 0.0))


@lru_cache(None)
def weight_local():
    """평형추(제 좌표: 가운데 원점, 뒷면 z = 0)"""
    return cyl(CW_R, 0.0, CW_T, n=128) - cyl(CW_HOLE / 2, -1.0, CW_T + 1.0)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z1 - CAP_Z0) - cyl(K.FIT_D / 2, -1.0, AX_END + 0.2 - CAP_Z0, n=64)


@lru_cache(None)
def bucket_local():
    """두레박(뽑는 좌표: 바닥 z = 0, 위가 +z). 테의 왼쪽과 오른쪽에 끈을 거는 틈"""
    m = cyl(BK_R, 0.0, BK_H, n=128) - cyl(BK_IR, BK_FLOOR, BK_H + 1.0, n=128)
    slit = mf.Manifold.cube((2 * BK_R + 2, SLIT_W, SLIT_D + 1.0)).translate((-BK_R - 1, -SLIT_W / 2, BK_H - SLIT_D))
    m -= slit
    return m


@lru_cache(None)
def load_local():
    """물 추(뽑는 좌표: 바닥 z = 0)"""
    return cyl(LOAD_R, 0.0, LOAD_H, n=128) + cyl(KNOB_R, LOAD_H - 0.01, LOAD_H + KNOB_H)


def upright(m, x, y0):
    """뽑는 좌표(z 가 위) → 세계: 위가 +y, 바닥 y0, 가운데 (x, BK_Z)"""
    return m.rotate((-90.0, 0.0, 0.0)).translate((x, y0, BK_Z))


def pole_at(al):
    return pole_local().rotate((0, 0, 180.0 - al)).translate((P[0], P[1], 0))


def weight_at(al):
    c = world((-R_CW, 0.0), al)
    return weight_local().translate((c[0], c[1], CW_Z0))


def rope_path(al):
    """끈의 가운데 선(세계 xy): 왼쪽 틈 → 핀 위 → 오른쪽 틈"""
    x, y = pin_xy(al)
    rim = y - RIM_DROP
    knot = rim - SLIT_D + 1.6
    r = K.SKEWER_D / 2 + ROPE_D / 2
    side, inn = BK_R + 0.9, BK_IR - 1.6                  # 틈 바깥으로 올라가는 끈, 안쪽 매듭
    arc = [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(math.pi - 0.3, 0.3, 24)]
    return [(x - inn, knot), (x - side, knot), (x - side, rim), *arc, (x + side, rim), (x + side, knot), (x + inn, knot)]


def rope_solid(al):
    ball = mf.Manifold.sphere(ROPE_D / 2 - 0.04, 12)
    pts = rope_path(al)
    z = BK_Z
    out = mf.Manifold()
    for a, b in zip(pts, pts[1:]):
        out += mf.Manifold.batch_hull([ball.translate((a[0], a[1], z)), ball.translate((b[0], b[1], z))])
    for q in (pts[0], pts[-1]):
        out += mf.Manifold.sphere(1.6, 16).scale((0.9, 0.9, 0.9)).translate((q[0], q[1], z))
    return out


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "축 꼬치": sk(P, -K.BOARD_T, AX_END),
         "마개": cap_solid().translate((P[0], P[1], CAP_Z0))}
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(al, cw=True):
    x, y0 = bk_bottom(al)
    pin = pin_xy(al)
    ring = cyl(K.RING_OD / 2, ZPR[0], ZPR[1], pin) - cyl(K.RING_D / 2, ZPR[0] - 1, ZPR[1] + 1, pin)
    d = {"지레": pole_at(al), "핀": sk(pin, *Z_PIN), "핀 고리": ring, "두레박": upright(bucket_local(), x, y0),
         "물 추": upright(load_local(), x, y0 + BK_FLOOR + 0.02), "끈": rope_solid(al)}
    if cw:
        d["평형추"] = weight_at(al)
    return d


POSES = [float(v) for v in np.linspace(A0, A1, 20)]
ASM = 0.0


# ═════════════════ 무게와 손 힘 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트(위아래 1.2 mm 는 꽉 참)일 때의 (무게 g, x, y, z). z 는 뽑는 높이 방향"""
    b = m.bounding_box()
    tot = mx = my = 0.0
    step = 0.4
    for z in np.arange(b[2] + step / 2, b[5], step):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= X.SKIN:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * step * RHO
                c = p.centroid
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
    return tot, mx / tot, my / tot


@lru_cache(None)
def weights():
    pin_g = math.pi * K.SKEWER_D ** 2 / 4 * SK_PIN * 0.7e-3
    ring_g = math.pi / 4 * (K.RING_OD ** 2 - K.RING_D ** 2) * 2 * RHO
    return dict(pole=mass_props(pole_local()), pole_full=mass_props(pole_local(), True), cup=mass_props(bucket_local(), True)[0],
                load=mass_props(load_local(), True)[0], cw=mass_props(weight_local(), True)[0], pin=pin_g + ring_g + 0.1)


def torque(al, cw, load, full_pole=False):
    """축 둘레의 무게 돌림힘 g mm(+ 는 긴 끝을 아래로)"""
    w = weights()
    m, x, y = w["pole_full" if full_pole else "pole"]
    wx = lambda p: world(p, al)[0] - P[0]          # noqa: E731  긴 끝 쪽이 음수
    t = -m * wx((x, y)) - (w["cup"] + (w["load"] if load else 0.0) + w["pin"]) * wx((L_LONG, 0.0))
    if cw:
        t -= w["cw"] * wx((-R_CW, 0.0))
    return t


def hand(al, cw, load, full_pole=False):
    """두레박 핀 자리에서 막대를 받치는 데 드는 힘 g(그램 무게). + 는 위로 받침(들어 올림), - 는 아래로 끌어내림"""
    return torque(al, cw, load, full_pole) / (P[0] - pin_xy(al)[0])


def friction(mu=0.3):
    w = weights()
    tot = w["pole"][0] + w["cup"] + w["load"] + w["cw"] + w["pin"]
    return mu * (BORE / 2) * tot / (L_LONG * math.cos(max(abs(A0), A1) * DEG))


def table(full_pole=False):
    """{(추, 물): (가장 작은 힘, 가장 큰 힘)} g"""
    out = {}
    for cw in (True, False):
        for load in (True, False):
            v = [hand(float(a), cw, load, full_pole) for a in np.linspace(A0, A1, 9)]
            out[cw, load] = (min(v), max(v))
    return out


def mid(cw, load):
    return hand(AMID, cw, load)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e, cw=True):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    bx = -BK_R
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "본": ("fix", fat(panel_outline()), PAN_T),
         "축 기둥": ("fix", fat(circ(POST_R, P)), POST_TOP),
         "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, P)), AX_END),
         "마개": ("fix", fat(circ(CAP_R, P)), CAP_Z1),
         "멈춤 기둥": ("fix", fat(stop_outline()), Z1),
         "지레": ("p", fat(pole_outline().difference(unary_union([circ(BORE / 2), slot_plan()]))), Z1),
         "평형추 기둥": ("p", fat(circ(CWP_R, (-R_CW, 0.0))), CW_Z1),
         "줄 핀": ("p", fat(circ(K.SKEWER_D / 2, (L_LONG, 0.0))), Z_PIN[1]),
         "줄 핀 고리": ("p", fat(circ(K.RING_OD / 2, (L_LONG, 0.0))), ZPR[1]),
         "두레박": ("b", fat(box(bx, 0.0, -bx, BK_H)), BK_Z + BK_R),
         "물 추 꼭지": ("b", fat(box(-KNOB_R, BK_H - 1.0, KNOB_R, BK_FLOOR + LOAD_H + KNOB_H)), BK_Z + KNOB_R)}
    if cw:
        d["평형추"] = ("p", fat(circ(CW_R, (-R_CW, 0.0))), CW_Z1)
    return d


def swing_path():
    def fn(al, e):
        return {"p": (180.0 - al, P), "b": (0.0, bk_bottom(al))}
    return X.Path("막대, 평형추, 두레박 아무 데나 잡고 끝에서 끝까지 움직이기", fn, A0, A1, "swing",
                  same="축은 굵은 기둥, 끝 각은 홈 끝이 멈춤 기둥에 닿는 자리이고 둘레 오차로는 1도 안쪽만 바뀜")


def pinch_plays():
    g = (BORE - 2 * POST_R) / 2
    return {"p": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)],
            "b": [(0.0, 10.0, 0.0), (0.0, -10.0, 0.0), (0.0, 0.0, 1.0), (0.0, 0.0, -1.0)]}


def pinch_skip():
    own = "제 축 기둥과 꼬치에 끼운 짝"
    return {frozenset(("지레", "축 기둥")): own, frozenset(("지레", "축 꼬치")): own, frozenset(("지레", "마개")): own}


def pinch_solids(cw):
    def fn(path, al, e):
        m = movers(min(max(al, A0), A1), cw)
        return [*statics().values(), *(v for k, v in m.items() if k != "끈")]
    return fn


@lru_cache(None)
def nip(cw=True):
    return X.Pinch(lambda e: pinch_bodies(e, cw), [swing_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True,
                   confirm=X.no_finger(pinch_solids(cw)))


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
    dict(file="457-panel.stl", label="본(받침 기둥과 우물을 새긴 판, 축 기둥과 멈춤 기둥이 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 나무색"),
    dict(file="457-pole.stl", label="긴 막대(평형추 끼우는 기둥이 한 몸)", count=1, make=lambda: flat_make(pole_local()),
         pose="눕힌 채 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="457-weight.stl", label="평형추(가운데 구멍 난 둥근 덩이)", count=1, make=lambda: flat_make(weight_local()),
         pose="눕혀 뽑아요. 무게가 중요하니 채움 100퍼센트로, 돌빛"),
    dict(file="457-bucket.stl", label="두레박(끈 거는 틈 둘)", count=1, make=lambda: flat_make(bucket_local()),
         pose="바닥을 아래로 세워 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="457-water.stl", label="물 추(두레박에 담는 물)", count=1, make=lambda: flat_make(load_local()),
         pose="둥근 면을 아래로 세워 뽑아요. 채움 100퍼센트, 파란색"),
    dict(file="457-cap.stl", label="마개", count=1, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="긴 막대의 축(본의 축 기둥 속)", at=[H_P]),
    dict(len=SK_PIN, count=1, use="두레박 끈을 거는 핀", at=["긴 막대"]),
    dict(len=SK_PEG, count=len(H_PEG), use="본을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 1}
ROPE_LEN = LineString(rope_path(ASM)).length
CORD_CM = int(math.ceil((ROPE_LEN + 60.0) / 50.0) * 5)
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CM} cm 1줄")]
CUT_TXT = f"{SK_AX} mm 1개, {SK_PIN} mm 1개, {SK_PEG} mm {len(H_PEG)}개"


# ═════════════════ 학생 글 ═════════════════
def _g(v):
    return f"{abs(v):.0f}"


W_FULL_CW, W_FULL_NO = mid(True, True), mid(False, True)
W_EMPTY_CW, W_EMPTY_NO = mid(True, False), mid(False, False)

GUIDE = dict(
    principle="긴 막대는 받침 기둥 위의 축을 중심으로 시소처럼 기울어요. 긴 쪽 끝에는 두레박이 달려 있고, 짧은 쪽에는 평형추가 있어요. "
              "평형추는 물이 든 두레박 쪽이 내려가려는 것을 반쯤 덜어 주어요. 그래서 물이 든 두레박을 올릴 때는 힘이 덜 들고, 그 대신 빈 두레박을 내릴 때는 힘을 주어 끌어내려야 해요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 끈 {CORD_CM} cm 도 준비해요.",
        f"본을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. {SK_AX} mm 꼬치 1개는 {H_P} 구멍의 둥근 기둥 속에 뒤판 뒷면까지 꽂아요.",
        f"긴 막대의 큰 구멍을 {H_P} 기둥에 끼우고, 둥근 홈에는 왼쪽의 작은 멈춤 기둥이 들어가게 해요. 마개를 눌러 끼워요.",
        f"긴 막대의 왼쪽 끝 구멍에 {SK_PIN} mm 꼬치 1개를 바닥까지 꽂아요. 끈 {CORD_CM} cm의 두 끝에 굵은 매듭을 짓고, 두레박 테의 두 틈에 안쪽에서 하나씩 걸어요.",
        "끈 가운데를 핀에 걸고 2 mm 고리를 눌러 끼워요. 두 끝의 길이를 같게 해서 두레박이 똑바로 매달리게 해요.",
        "평형추를 긴 막대의 오른쪽 기둥에 끼워요. 물 추를 두레박에 담아요. 왼쪽 끝을 손끝으로 들어 올려 두레박이 우물에서 나오게 해 보세요.",
        "평형추를 빼고 똑같이 들어 올려 힘을 견줘요. 물 추를 꺼낸 빈 두레박도 평형추를 끼운 채 내려 보고 뺀 채 내려 보세요.",
    ],
    ask=["평형추가 있을 때와 없을 때, 물이 든 두레박을 올리는 힘은 어느 쪽이 더 클까요? 왜 그럴까요?",
         "평형추를 끼우면 빈 두레박을 내릴 때는 어떻게 될까요?",
         "평형추를 물이 든 두레박 무게와 똑같이 맞추면 무엇이 좋고 무엇이 나빠질까요?"],
    simplify=[
        "원래 그림의 받침 기둥과 우물은 뒤의 본에 새긴 금이에요. 진짜 물 대신 출력한 물 추를 담고, 물은 손으로 꺼내어 쏟은 셈 쳐요.",
        "3D 모델의 물받이 통과 두레박을 기울이는 걸이는 만들지 않았어요.",
        "원래 사슬 하나 대신, 두레박 양옆에 거는 끈 하나를 가운데에서 핀에 걸었어요.",
        "지레가 너무 가지 않게 둥근 홈과 멈춤 기둥을 더했어요. 그래서 오르내리는 폭은 3D 모델보다 조금 작아요.",
        f"평형추를 끼웠을 때 물이 든 두레박을 올리는 힘은 약 {_g(W_FULL_CW)} 그램 물건을 드는 만큼, 뺐을 때는 약 {_g(W_FULL_NO)} 그램 물건을 드는 만큼이에요. 빈 두레박은 평형추가 있으면 약 {_g(W_EMPTY_CW)} 그램만큼 끌어내려야 해요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 평형추와 물 추는 속을 꽉 채워야(채움 100퍼센트) 힘 차이가 잘 느껴져요. "
         "힘이 작으니 막대 왼쪽 끝을 새끼손가락 하나로 살며시 올려 보세요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def zin(h, b):
    """눕혀 뽑는 판의 판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def stress_rows():
    H = X.HOLD
    zm = (Z0 + Z1) / 2 - PAN_T
    f_long = H * L_LONG / R_STOP                  # 긴 끝을 밀 때 멈춤 기둥
    f_short = H * R_CW / R_STOP                   # 평형추를 밀 때 멈춤 기둥
    piv = max(f_long - H, f_short + H)
    stop = max(f_long, f_short)
    fan_end = pole_outline().intersection(box(58.0, -40, 58.2, 40)).bounds
    w58 = fan_end[3] - fan_end[1]
    T = Z1 - Z0
    zout = lambda w: (w * T ** 3 - (w - 2 * X.WALL) * (T - 2 * X.SKIN) ** 3) / (6 * T)      # noqa: E731
    return [(f"축 기둥 뿌리(긴 끝이나 평형추를 50 뉴턴으로 눌러 멈춤에 걸림: 축에 {piv:.0f} 뉴턴)", X.post_stress(piv * zm, POST_R, K.FIT_D / 2), X.LIM_X),
            (f"멈춤 기둥 뿌리({stop:.0f} 뉴턴, 길쭉한 단면 속에 드는 네모로 셈, 뿌리 몫 1.5배)", 1.5 * stop * zm / (2 * STOP_R * math.cos(30 * DEG) * (2 * STOP_A + STOP_R) ** 2 / 6), X.LIM_X),
            ("긴 막대(끝을 50 뉴턴, 넓은 뿌리가 끝나는 자리, 판 안)", H * (L_LONG - 58.0) / zin(w58, T), X.LIM_P),
            ("긴 막대(끝을 앞으로 50 뉴턴, 같은 자리)", H * (L_LONG - 58.0) / zout(w58), X.LIM_P),
            ("짧은 막대(평형추를 50 뉴턴, 넓은 뿌리 왼쪽 끝 자리, 판 안)", H * (R_CW - 8.0) / zin(18.0, T), X.LIM_P),
            ("짧은 막대(평형추를 앞으로 50 뉴턴)", H * (R_CW - 8.0) / zout(18.0), X.LIM_P),
            ("평형추 기둥 뿌리(평형추를 50 뉴턴)", X.post_stress(H * (CW_Z0 + CW_T / 2 - Z1), CWP_R), X.LIM_X),
            ("줄 핀 꼬치(두레박을 50 뉴턴으로 당김, 끈이 고리에 닿은 자리)", X.skewer(H, ZPR[0] - Z1, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("줄 핀 구멍 벽 눌림(두레박을 50 뉴턴)", H / (K.SKEWER_D * (Z1 - PIN_SINK)), X.LIM_P),
            ("두레박 틈 아래 벽을 끈이 50 뉴턴으로 누름", H / 2 / (ROPE_D * (BK_R - BK_IR)), X.LIM_P)]


def anchors():
    pegs = [P, *(K.hole(h) for h in H_PEG)]
    tips = [(*world((L_LONG, 0.0), a), Z1) for a in (A0, A1)]
    cws = [(*world((-R_CW, 0.0), a), CW_Z1) for a in (A0, A1)]
    return X.anchor_pull(panel_outline(), pegs, {"축 마개": [(P[0], P[1], CAP_Z1)], "멈춤 기둥": [(STOP[0], STOP[1], Z1)],
                                                 "막대 긴 끝": tips, "평형추": cws})


# ═════════════════ 검사 ═════════════════
def seen():
    def pole_(al):
        return [np.array((*world((u, v), al), Z1 + 0.05)) for u in (-30.0, 60.0, 80.0, 100.0) for v in (-3.0, 3.0)]

    def bucket_(al):
        x, y = bk_bottom(al)
        return [np.array((x + dx, y + dy, BK_Z + math.sqrt(max(BK_R ** 2 - dx * dx, 0.0)) + 0.1)) for dx in (-8.0, 0.0, 8.0) for dy in (3.0, 12.0, 25.0)]

    def cw_(al):
        c = world((-R_CW, 0.0), al)
        return [np.array((c[0] + 14 * math.cos(a), c[1] + 14 * math.sin(a), CW_Z1 + 0.05)) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]

    def solids(al):
        return [m for n, m in {**statics(), **movers(al)}.items() if n not in ("뒤판", "끈")]
    eye = X.model_eye((0.05, 1.75, 6.5), (0.05, 1.60, 0.15), (-5.0, 100.0, Z1), 55.0)
    return X.seen({"긴 막대": pole_, "두레박": bucket_, "평형추": cw_}, solids, [float(v) for v in np.linspace(A0, A1, 4)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_P, *H_PEG]
    ext = []
    for a in POSES:
        ext.append(at_al(pole_outline(), a).bounds)
        ext.append(circ(CW_R, world((-R_CW, 0.0), a)).bounds)
        x, y = bk_bottom(a)
        ext.append((x - BK_R, y, x + BK_R, y + BK_H))
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    low = min(bk_bottom(a)[1] for a in POSES)
    po = panel_outline().bounds
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 본은 바닥판 윗면 위, 움직이는 것은 바닥판에서 18 mm 넘게 위",
             all(K.name_of(*K.hole(h)) == h for h in holes) and po[1] >= K.BASE_TOP and po[3] <= K.BOARD_Y[1]
             and all(panel_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes())
             and low - K.BASE_TOP >= 18.0 and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[1] >= K.BASE_TOP + 18,
             f"축 {H_P}, 본 꼬치 {', '.join(H_PEG)}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm. 두레박 바닥이 가장 낮을 때 {low:.1f}(바닥판 윗면 {K.BASE_TOP:g})")
    pins = [pin_xy(a) for a in (A0, A1)]
    rope_lens = [LineString(rope_path(float(a))).length for a in POSES]
    stop_in = [float((movers(a)["지레"] ^ K.prism(stop_outline(), PAN_T, Z1)).volume()) for a in (A0 + 0.1, A1 - 0.1, A0 - 1.5, A1 + 1.5)]
    rows.add("요점: 막대가 축 둘레로 기울어 긴 끝의 두레박이 오르내리고 평형추는 반대로 움직임. 홈 끝이 멈춤 기둥에 닿아 멎음",
             pins[1][1] - pins[0][1] > 60 and world((-R_CW, 0), A1)[1] < world((-R_CW, 0), A0)[1] - 30
             and max(stop_in[:2]) <= X.TOL_V and min(stop_in[2:]) > 0.3 and max(rope_lens) - min(rope_lens) < 0.01,
             f"막대 각 {A0:g}에서 {A1:g}도, 두레박 {pins[1][1] - pins[0][1]:.1f} mm 오르내림, 평형추 {world((-R_CW, 0), A0)[1] - world((-R_CW, 0), A1)[1]:.1f} mm. "
             f"끝 0.1도 안쪽 겹침 {max(stop_in[:2]):.3f}, 1.5도 넘어가면 {min(stop_in[2:]):.1f} 세제곱 mm 로 막힘")
    wt = weights()
    tb, tf, fr = table(), table(True), friction()
    ok_f = all(t[True, False][1] < -fr and t[True, True][0] > fr and t[False, True][0] > 2.0 * t[True, True][1] and t[False, False][0] > fr for t in (tb, tf))
    txt = lambda k: f"{tb[k][0]:.1f}에서 {tb[k][1]:.1f}"          # noqa: E731
    rows.add("추가 있고 없고의 차이: 평형추가 있으면 빈 두레박은 끌어내려야 하고 물이 든 두레박은 올려야 함. 평형추가 없으면 올리는 힘이 두 배 넘게 큼", ok_f,
             f"두레박 핀에서 막대를 받치는 힘(그램 무게, 음수는 끌어내림). 평형추 있음: 물 있음 {txt((True, True))}, 빈 두레박 {txt((True, False))}. 평형추 없음: 물 있음 {txt((False, True))}, 빈 두레박 {txt((False, False))}. "
             f"마찰(0.3) {fr:.2f}. 무게: 평형추 {wt['cw']:.1f}, 물 추 {wt['load']:.1f}, 두레박 {wt['cup']:.1f}, 막대(벽 4겹 속 15퍼센트) {wt['pole'][0]:.1f}, 속까지 채우면 {wt['pole_full'][0]:.1f} 그램"
             f"(속까지 채운 막대: 평형추 있음 물 {tf[True, True][0]:.1f}, 빈 {tf[True, False][1]:.1f}, 평형추 없음 물 {tf[False, True][0]:.1f})")
    gap_b = min(at_al(pole_outline(), a).distance(box(bk_bottom(a)[0] - BK_R, bk_bottom(a)[1], bk_bottom(a)[0] + BK_R, bk_bottom(a)[1] + BK_H)) for a in POSES)
    rows.add("두레박과 막대 사이에 손가락 굵기(16 mm)보다 넓은 틈", gap_b >= 16.0, f"가장 가까울 때 {gap_b:.1f} mm")
    jobs = [*X.pinch_jobs("nip(True)", 4), *X.pinch_jobs("nip(False)", 2)]
    J, cpu = X.run_jobs(__file__, jobs)
    rows.pinch(nip(True).merge([J[j] for j in X.pinch_jobs("nip(True)", 4)]), "손가락 끼임(평형추를 끼움): 뒤판, 바닥판, 본, 축 기둥과 꼬치와 마개, 멈춤 기둥, 막대, 평형추, 줄 핀과 고리, 두레박과 물 추")
    rows.pinch(nip(False).merge([J[j] for j in X.pinch_jobs("nip(False)", 2)]), "손가락 끼임(평형추를 뺌: 드러난 평형추 기둥)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 막대를 뒤로 밀면 0.6 mm 뒤의 본이 받고, 앞으로 당기면 마개가 빠짐")
    rows.pegs(anchors(), len(H_PEG) + 1)
    v, who, n = X.overlap(statics(), lambda a: {k: m for k, m in movers(a).items() if k != "끈"}, POSES)
    v2, who2, _ = X.overlap(statics(), lambda a: {"끈": movers(a)["끈"]}, POSES)
    rows.add("실제 입체끼리 겹침 0(20자세, 끈은 고정 부품과)", v <= X.TOL_V and v2 <= X.TOL_V,
             f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈 {v2:.4f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    slit = [float((m["끈"] ^ m["두레박"]).volume())]
    rows.add("끈이 두레박 틈을 지나며 파고들지 않음", slit[0] < 0.5, f"겹침 {slit[0]:.3f} 세제곱 mm(매듭 자리)")
    rows.add("스치는 틈: 막대 뒤와 본 0.6, 평형추와 막대 0.4, 두레박 뒤와 본, 큰 구멍 한쪽",
             Z0 - PAN_T >= 0.4 and CW_Z0 - Z1 >= 0.3 and BK_Z - BK_R - PAN_T >= 0.8 and (BORE / 2 - POST_R) >= 0.3 and CAP_Z0 - Z1 >= 0.3,
             f"본과 {Z0 - PAN_T:.1f}, 평형추 {CW_Z0 - Z1:.1f}, 두레박 {BK_Z - BK_R - PAN_T:.1f}, 구멍 {BORE / 2 - POST_R:.1f}, 마개 {CAP_Z0 - Z1:.1f} mm")
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PEG), ("축 꼬치", S0["축 꼬치"], z, 40.0),
             ("지레", m["지레"], z, 40.0), ("마개", S0["마개"], z, 20.0), ("핀", m["핀"], z, 30.0), ("핀 고리", m["핀 고리"], z, 12.0),
             ("평형추", m["평형추"], z, 30.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    od.append(("두레박에 물 추 담기", X.slide_in(m["물 추"], [m["두레박"]], (0, 1, 0), 40.0)))
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때, 물 추를 위에서 담을 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and AX_END - CAP_Z0 >= 2.0 and AX_END <= CAP_Z1 - 0.8 and Z_PIN[1] >= ZPR[1]
              and Z1 - PIN_SINK >= 7.0 and -K.BOARD_T + SK_PEG <= PAN_T and RINGS == {2: 1})
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 핀이 막대 속 7 mm 이상, 본 꼬치는 앞으로 안 튀어나옴", ok_len,
             f"{CUT_TXT}. 축 앞 끝 {AX_END:g}, 핀 {Z_PIN[1]:g}, 본 꼬치 {-K.BOARD_T + SK_PEG:g}. 핀이 막대 속 {Z1 - PIN_SINK:.1f} mm, 고리 2 mm 1개, 끈 {CORD_CM} cm")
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


# ═════════════════ 그림 ═════════════════
COL = dict(pole=("#c79a5f", "#7a5426"), weight=("#a8a29e", "#57534e"), bucket=("#b98a52", "#6b4423"), water=("#7cc4f5", "#1d6fa5"),
           cap=("#cbd5e1", "#475569"))
ROPE_COL = "#7a5a2a"


def front(al):
    """앞에서 본 모양(세계 좌표)"""
    x, y = bk_bottom(al)
    pin = pin_xy(al)
    c = world((-R_CW, 0.0), al)
    return dict(panel=panel_plan(), eng=engraving(), posts=unary_union([circ(POST_R, P), stop_outline()]),
                pole=at_al(pole_plan(), al), cwpost=circ(CWP_R, c), pinring=circ(K.RING_OD / 2, pin).difference(circ(K.RING_D / 2, pin)),
                pin=circ(K.SKEWER_D / 2, pin), cap=circ(CAP_R, P), weight=circ(CW_R, c).difference(circ(CW_HOLE / 2, c)),
                bucket=box(x - BK_R, y, x + BK_R, y + BK_H),
                water=unary_union([box(x - LOAD_R, y + BK_FLOOR, x + LOAD_R, y + BK_FLOOR + LOAD_H), box(x - KNOB_R, y + BK_FLOOR + LOAD_H - 0.5, x + KNOB_R, y + BK_FLOOR + LOAD_H + KNOB_H)]),
                rope=LineString(rope_path(al)).buffer(ROPE_D / 2, 8))


def draw_panel(f, g):
    f.path(g["panel"], "#f1f5f9", "#64748b", 1.0)
    f.path(g["eng"], "#64748b", "none", 0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")


def draw_mech(f, g, load=True):
    f.path(g["pole"], *COL["pole"], 1.0, 0.97)
    f.path(g["weight"], *COL["weight"], 1.0, 0.92)
    f.path(g["cwpost"], *COL["pole"], 1.0)
    f.path(g["bucket"], *COL["bucket"], 1.0, 0.95)
    if load:
        f.path(g["water"], *COL["water"], 0.8, 0.7)
    f.path(g["rope"], ROPE_COL, ROPE_COL, 0.4)
    f.path(g["pinring"], "#99d6cc", "#0f766e", 1.0)
    f.path(g["pin"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["cap"], *COL["cap"], 1.0)


def draw_assembly():
    f = K.Fig(1500, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 두레박을 다 내린 자리와 다 올린 자리예요. 평형추를 끼웠다 뺐다 하며 올리는 힘을 견줘요.", "s", "start", px=True)
    f.at(730, 890, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    draw_panel(f, g)
    f.path(g["posts"], "#e2e8f0", "#475569", 1.0)
    for a in (A0, A1):
        q = front(a)
        for k in ("pole", "bucket", "weight"):
            f.path(q[k], "none", "#64748b", 0.9)
    draw_mech(f, g)
    pin, c = pin_xy(ASM), world((-R_CW, 0.0), ASM)
    bx, by = bk_bottom(ASM)
    f.label(*world((78.0, -3.0), ASM), -52, 62, "긴 막대", "end", "s")
    f.label(c[0], c[1] + 14, 124, 165, "평형추(뺄 수 있어요)", "start", "s")
    f.label(P[0] + 4, P[1] - 5, 124, 108, f"축 기둥과 마개({H_P})", "start", "s")
    f.label(P[0] + 6, 60.0, 124, 60, "받침 기둥(새긴 금)", "start", "s")
    f.label(STOP[0], STOP[1] - 2, -20, 82, "멈춤 기둥", "start", "s")
    f.label(pin[0], pin[1] + 2, -124, 160, "줄 핀과 고리", "end", "s")
    f.label(bx - 10, by + BK_H + 14, -124, 118, "끈", "end", "s")
    f.label(bx - BK_R, by + 14, -124, 78, "두레박", "end", "s")
    f.label(bx - 2, by + 8, -124, 52, "물 추", "end", "s")
    f.label(WX - 22, 25.0, -124, 24, "우물(새긴 금)", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1500, 1150)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(panel=(380, 330, 2.6), pole=(1080, 250, 4.0), weight=(850, 620, 4.2), bucket=(1090, 620, 4.2), water=(1280, 620, 4.2), cap=(850, 880, 4.2))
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
    K.notes(f, 1070, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.",
                      f"더 살 것: 끈 {CORD_CM} cm 1줄. 평형추와 물 추는 속을 꽉 채워(채움 100퍼센트) 뽑아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    pan = panel_plan()
    posts = g["posts"]
    bk = unary_union([g["bucket"], g["rope"]])
    pin = unary_union([g["pinring"], g["pin"]])
    done = [pan]
    bx, by = bk_bottom(ASM)
    loose = affinity.translate(g["bucket"], 24.0, 0.0)
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[pan, posts], sk=[*H_PEG, H_P]),
        dict(cap=T[2], old=done, sk_old=H_PEG, new=[g["pole"], g["cap"]]),
        dict(cap=T[3], old=[pan, g["pole"], g["cap"]], sk_old=H_PEG, new=[g["pin"], loose]),
        dict(cap=T[4], old=[pan, g["pole"], g["cap"]], sk_old=H_PEG, new=[bk, pin]),
        dict(cap=T[5], old=[pan, g["pole"], g["cap"], bk, pin], sk_old=H_PEG, new=[g["weight"], g["water"]], arrows=[(bx - 18, by + 60, bx - 18, by + 90)]),
        dict(cap=T[6], old=[pan, g["pole"], g["cap"], bk, pin, g["water"]], sk_old=H_PEG, arrows=[(bx - 18, by + 60, bx - 18, by + 90)],
             text=[(75, 150, "평형추를 빼요")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG), sk_(SK_AX, H_P, S_["축 꼬치"])]),
        dict(text=T[2], add=[pr("pole", m["지레"]), pr("cap", S_["마개"])]),
        dict(text=T[3], add=[sk_(SK_PIN, "긴 막대", m["핀"]), pr("bucket", m["두레박"]), dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=m["끈"])]),
        dict(text=T[4], add=[dict(kind="ring", t=2, solid=m["핀 고리"])]),
        dict(text=T[5], add=[pr("weight", m["평형추"]), pr("water", m["물 추"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
