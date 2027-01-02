# 186 편심 막대 분리 장치 — 출력만으로 만들기(구멍판, 세운 뒤판 정면)
# 돌림 손잡이(편심 5.5 mm 의 핀)가 편심 막대를 좌우로 11 mm 오가게 하고, 막대 오른쪽 끝의 아래로 열린 홈(갭)이 팔의 핀을 물어 팔을 흔들어요.
# 아래 손잡이를 잡아 올려 덮개의 ㄱ자 홈 끝 노치 a 에 걸면 막대 받침이 막대를 12 mm 들어 핀이 홈에서 빠지고, 막대만 헛오가요.
# 설계표(docs/mm507-sheets/186.md)의 「막대 위 레버의 턱이 핀을 누름」 대신, 덮개 홈으로 곧게 오르는 받침(손잡이 한 몸)이 막대를 아래에서 수평으로 들어요.
#   레버·턱 꼴은 끼임 셈에서 크게 넘어(2026-12-23 보류, 186~326 N) 바꿨어요. 막대 구동은 편심 원판 대신 세로 홈에 핀을 끼우는 꼴(스카치 요크)이에요.
# 덮개(폭 6 창) 안의 팔·막대·받침·크랭크 원판은 손가락이 못 닿아 끼임 몸에서 빼고 창 검사로 대신해요(n198·n284 의 꼴).
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. th: 크랭크 각, sl: 받침이 ㄱ자 홈을 따라간 길이(0 = 맨 아래).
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
import stage as ST  # noqa: E402

NO = 186
NAME = "편심 막대 분리 장치"
MODEL = "m186"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O = "M15"                                              # 팔의 흔들 축
H_REST = "G9"                                            # 막대 왼쪽을 받치는 꼬치(내려졌을 때)
H_POST = ["C1", "E1", "P1", "C8", "P8", "C15", "E15", "P15"]          # 덮개를 붙드는 꼬치
O, REST = K.hole(H_O), K.hole(H_REST)                    # (20, 160), (-40, 100)
C = (-60.0, 110.0)                                       # 크랭크 축(덮개의 통이 받침. 뒤판에는 꼬치 없음)
E = 5.5                                                  # 편심
YR = REST[1] + K.SKEWER_D / 2 + 7.0                      # 편심 막대 가운데 높이(내려졌을 때)
PIN0 = YR + 0.35                                         # 팔 핀 높이(팔이 곧게 늘어졌을 때)
LA = O[1] - PIN0                                         # 팔 길이
PR = K.SKEWER_D / 2                                      # 팔 핀(꼬치 토막)
GAB, MOUTH = K.SKEWER_D / 2 + 0.75, 9.0                                   # 갭 반폭, 아래 벌린 입 반폭
XS = -10.0                                               # 받침의 두 기둥 x
Y_LOW, Y_UP = 45.0, 75.0                                 # 아래(손잡이), 위 기둥 높이
XU = XS + 28.0                                           # 위 기둥은 비스듬히 오른쪽(두 홈의 곧은 곳 어디서도 받침이 기울지 않게)
UP, SHIFT, DROP = 16.0, 11.0, 3.0                        # ㄱ자 홈: 올림, 옆으로, 노치에 내려앉음
RC = 3.0                                                 # 홈 꺾이는 데의 둥근 반지름: 꺾이는 데도 폭이 같아 눌린 손가락(7.5)이 못 빠져나감
_QA = lambda cx, cy, a0, a1: [(cx + RC * math.cos(math.radians(a)), cy + RC * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 24)]   # noqa: E731
J0 = LineString([(0.0, 0.0), *_QA(RC, UP - RC, 180.0, 90.0), *_QA(SHIFT - RC, UP - RC, 90.0, 0.0), (SHIFT, UP - DROP)])   # 받침이 가는 길(두 홈 같음)
SL_END = J0.length
TAB_GAP = 1.0                                            # 내려졌을 때 받침과 막대 사이
TAB_X = (-36.0, -4.0)
LIFT = UP - DROP - TAB_GAP                               # 노치에 걸렸을 때 막대가 들리는 높이 12
STEM_R, SHO_R = K.SKEWER_D / 2, 6.0                      # 받침의 두 기둥은 꼬치 토막(홈을 좁히려고)
SLOT_R = STEM_R + 0.2                                    # 덮개 ㄱ자 홈 반폭(폭은 눌린 손가락 7.5 보다 좁음)
SK_STEM = 25

# ═════════════════ 앞뒤 ═════════════════
ZA = (0.8, 5.8)                                          # 팔
ZR = (7.0, 12.0)                                         # 막대, 받침
ZPIN = (1.0, 11.0)                                       # 팔 핀(10 mm)
ZCP = (7.0, 17.0)                                        # 크랭크 핀(10 mm)
ZC0, ZC1, ZCH, ZCT = 13.0, 16.0, 19.4, 27.9              # 크랭크 원판 뒤, 원뿔 시작, 통 시작, 통 끝
ZBOSS = 19.6                                             # 덮개 크랭크 통의 뒤 끝
Z0, Z1 = 27.0, 30.0                                      # 덮개 앞판
ZF = (30.3, 35.3)                                        # 손잡이 원판, 바늘
ZSTUB = 35.3
ZSHO = 26.9                                              # 받침 기둥의 굵은 밑동 끝
ZPAD = (30.3, 33.3)                                      # 아래 손잡이, 위 멈춤 단추
ZKN = 45.3                                               # 돌림 손잡이 기둥 앞 끝
Z_RING = 35.5
SK_REST, SK_O, SK_POST, SK_PIN = 20, 45, 35, 10
HUB_R, CR_R, HEX = 8.0, 11.0, 12.0
R_DISC, R_KN, KN_R = 24.0, 17.0, 5.0
PAD_R, CAP_R = 12.0, 7.0
NEEDLE = 38.0
ARM_W, NEEDLE_W = 15.0, 12.0

COV = (-85.0, 8.5, 58.0, 171.5)                          # 덮개 겉 (x0, y0, x1, y1)
WALL_T = 2.4
TIES = (-30.0, 34.0)                                     # 창 사이 세로 살(뒤에 막대를 앞에서 붙드는 갈비)
WIN_Y = (90.0, 99.0, 108.0, 117.0, 126.0, 135.0)
WIN_X = (-46.0, 46.0)
SLOT_W = 6.0


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def cone(r0, r1, z0, z1, c=(0.0, 0.0)):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, 96).translate((c[0], c[1], z0))


def ring(c, z, t):
    return ST.ring(t).translate((c[0], c[1], z))


def hexa(c=(0.0, 0.0), extra=0.0, deg=0.0):
    return K.hex_shape(c[0], c[1], HEX + extra, deg)


# ═════════════════ 움직임 ═════════════════
def jpos(sl):
    """받침의 옮김 (dx, dy): 위로 UP, 오른쪽으로 SHIFT, 노치로 DROP (sl 은 길을 따라 간 거리)"""
    q = J0.interpolate(min(max(sl, 0.0), SL_END))
    return (q.x, q.y)


def rod_lift(sl):
    return max(jpos(sl)[1] - TAB_GAP, 0.0)


def rod_dx(th):
    return E * math.cos(th * DEG)


def arm_engaged(th):
    return math.degrees(math.asin(rod_dx(th) / LA))


def pin_at(phi):
    return (O[0] + LA * math.sin(phi * DEG), O[1] - LA * math.cos(phi * DEG))


# ═════════════════ 평면 윤곽 ═════════════════
def gab_cut():
    """갭(가운데가 원점): 위는 반원, 곧은 벽 2 mm, 아래는 벌린 입"""
    seat = unary_union([circ(GAB, n=96), box(-GAB, -2.0, GAB, 0.0)])
    mouth = Polygon([(-GAB, -2.0), (GAB, -2.0), (MOUTH, -7.0), (MOUTH, -30.0), (-MOUTH, -30.0), (-MOUTH, -7.0)])
    return unary_union([seat, mouth])


ROD_END = 44.0


@lru_cache(None)
def rod_plan():
    """th = 90(가운데), 내려진 자리의 막대"""
    yoke = box(C[0] - 7.5, YR - 26.0, C[0] + 7.5, YR + 12.0)
    bar = box(C[0], YR - 7.0, ROD_END, YR + 8.0)
    g = unary_union([yoke, bar]).buffer(1.0, 16).buffer(-1.0, 16)
    slot = LineString([(C[0], YR - 23.2 + 3.0), (C[0], YR + 9.2 - 3.0)]).buffer(3.0, 32)
    return g.difference(unary_union([slot, affinity.translate(gab_cut(), O[0], YR)]))


@lru_cache(None)
def slider_plan():
    top = REST[1] + K.SKEWER_D / 2 - TAB_GAP
    tab = box(TAB_X[0], top - 8.0, TAB_X[1], top)
    bar = box(XS - 8.0, Y_LOW - 8.0, XS + 8.0, top - 4.0)
    side = box(XS, Y_UP - 7.0, XU + 8.0, Y_UP + 7.0)
    return unary_union([tab, bar, side]).buffer(1.0, 16).buffer(-1.0, 16)


def j_path(x, y):
    return affinity.translate(J0, x, y)


def j_slot(x, y):
    return j_path(x, y).buffer(SLOT_R, 32)


STEMS = ((XS, Y_LOW), (XU, Y_UP))


def tilt_place(t):
    """받침이 t도 기운 채 두 기둥이 홈 속에 있을 수 있으면, 아래 기둥이 설 수 있는 한 점. 없으면 None"""
    a = j_path(*STEMS[0]).buffer(SLOT_R - STEM_R, 16)
    v = (STEMS[1][0] - STEMS[0][0], STEMS[1][1] - STEMS[0][1])
    c, s_ = math.cos(t * DEG), math.sin(t * DEG)
    d = (c * v[0] - s_ * v[1] - v[0], s_ * v[0] + c * v[1] - v[1])
    both = a.intersection(affinity.translate(a, -d[0], -d[1]))
    return None if both.is_empty else both


def tilt_max():
    """두 기둥이 저마다 제 홈 속에 있는 채로 받침이 기울 수 있는 가장 큰 각(도)"""
    a = j_path(*STEMS[0]).buffer(SLOT_R - STEM_R, 16)
    v = (STEMS[1][0] - STEMS[0][0], STEMS[1][1] - STEMS[0][1])
    best = 0.0
    for t in np.arange(-25.0, 25.01, 0.1):
        c, s_ = math.cos(t * DEG), math.sin(t * DEG)
        d = (c * v[0] - s_ * v[1] - v[0], s_ * v[0] + c * v[1] - v[1])
        if a.intersects(affinity.translate(a, -d[0], -d[1])):
            best = max(best, abs(float(t)))
    return best


def windows():
    keep = unary_union([j_slot(*STEMS[0]).buffer(2.6, 16), j_slot(*STEMS[1]).buffer(2.6, 16), circ(14.5, C, 96), circ(11.0, O, 96)] + [circ(6.0, c) for c in post_c()]
                       + [box(x - 1.8, 80.0, x + 1.8, 145.0) for x in TIES])
    out = []
    for y in WIN_Y:
        s = LineString([(WIN_X[0] + SLOT_W / 2, y), (WIN_X[1] - SLOT_W / 2, y)]).buffer(SLOT_W / 2, 16).difference(keep)
        out += [g for g in getattr(s, "geoms", [s]) if g.area > 30.0]
    return out


def cover_outer():
    return box(*COV).buffer(-3.0, 16).buffer(3.0, 16)


def post_c():
    return [K.hole(h) for h in H_POST]


@lru_cache(None)
def plate_plan():
    cut = [*windows(), j_slot(*STEMS[0]), j_slot(*STEMS[1]), circ(HUB_R + 0.2, C, 128), circ(HUB_R + 0.2, O, 128)]
    cut += [circ(K.FIT_D / 2, c, 64) for c in post_c()]
    return cover_outer().difference(unary_union(cut))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def cover():
    wall = cover_outer().difference(box(*COV).buffer(-WALL_T, join_style=2))
    m = K.prism(plate_plan(), Z0, Z1) + K.prism(wall, 0.3, Z0 + 0.01)
    for c in post_c():
        m += K.prism(circ(5.0, c).intersection(cover_outer()).difference(circ(K.FIT_D / 2, c, 64)), 0.3, Z0 + 0.01)
    m += K.prism(circ(11.5, C).difference(circ(HUB_R + 0.2, C, 128)), ZBOSS, Z0 + 0.01)
    for x in TIES:
        m += K.prism(box(x - 1.5, 105.0, x + 1.5, 138.0), 13.0, Z0 + 0.01)
    for c in post_c():                                    # 벽이 꼬치 구멍을 조금 메우므로 마지막에 다시 뚫음
        m -= cyl(K.FIT_D / 2, 0.0, Z1 + 1.0, c, 64)
    return m


def arm_plan():
    return unary_union([circ(9.0), LineString([(0, 0), (0, -LA)]).buffer(ARM_W / 2, 32), circ(8.0, (0, -LA))])


@lru_cache(None)
def arm_local():
    """팔(흔들 축이 원점, 곧게 늘어진 자세): 납작한 팔 + 앞으로 통과 육각 돌기"""
    plan = arm_plan()
    m = K.prism(plan.difference(circ(K.TURN_D / 2, n=64)).difference(circ(K.FIT_D / 2, (0, -LA), 64)), *ZA)
    m += cyl(HUB_R, ZA[1] - 0.01, ZF[0]) - cyl(K.TURN_D / 2, 0.0, ZF[0] + 1.0, n=64)
    m += K.prism(hexa().difference(circ(K.TURN_D / 2, n=64)), ZF[0] - 0.01, ZSTUB)
    return m


@lru_cache(None)
def crank_local():
    """크랭크(축이 원점, th = 0 이면 핀이 오른쪽): 뒤 원판, 비탈, 통, 육각 돌기"""
    m = cone(CR_R, CR_R, ZC0, ZC1 + 0.01) + cone(CR_R, HUB_R, ZC1, ZCH) + cone(HUB_R, HUB_R, ZCH - 0.01, ZCT)
    m += cone(HUB_R, HEX / 2, ZCT, ZF[0]) + K.prism(hexa(), ZF[0] - 0.01, ZSTUB)
    return m - cyl(K.FIT_D / 2, ZC0 - 1.0, ZC0 + 4.0, (E, 0.0), 64)


@lru_cache(None)
def disc_local():
    """돌림 손잡이 원판(축이 원점)"""
    m = K.prism(circ(R_DISC, n=192).difference(hexa(extra=0.15)), *ZF)
    return m + cyl(KN_R, ZF[1] - 0.01, ZKN, (R_KN, 0.0))


def needle_plan():
    g = unary_union([circ(10.0), LineString([(0, 0), (0, -NEEDLE)]).buffer(NEEDLE_W / 2, 32)])
    return g.difference(hexa(extra=0.15))


@lru_cache(None)
def needle_local():
    m = K.prism(needle_plan(), *ZF)
    return m - cyl(2.5, ZF[1] - 0.8, ZF[1] + 1.0, (0.0, -NEEDLE), 48)


@lru_cache(None)
def rod_solid():
    return K.prism(rod_plan(), *ZR)


@lru_cache(None)
def slider_solid():
    m = K.prism(slider_plan(), *ZR)
    for c in STEMS:
        m += cyl(SHO_R, ZR[1] - 0.01, ZSHO, c)
    for c in STEMS:                                       # 기둥 꼬치를 눌러 끼우는 구멍(뚫림)
        m -= cyl(K.FIT_D / 2, ZR[0] - 1.0, ZSHO + 1.0, c, 64)
    return m


def pad_local(r):
    return K.prism(circ(r, n=128).difference(circ(K.FIT_D / 2, n=96)), *ZPAD)


# ═════════════════ 서 있는 것, 움직이는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침 꼬치": sk(REST, -K.BOARD_T, -K.BOARD_T + SK_REST), "받침 고리 4": ring(REST, 0.0, 4.0), "받침 고리 2": ring(REST, 4.0, 2.0),
         "팔 축 꼬치": sk(O, -K.BOARD_T, -K.BOARD_T + SK_O), "팔 축 고리": ring(O, Z_RING, 4.0), "덮개": cover()}
    for h in H_POST:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_POST)
    return d


def movers(s):
    """s = (th, sl, phi). phi 가 None 이면 물린 팔(th 를 따름)"""
    th, sl, phi = s
    phi = arm_engaged(th) if phi is None else phi
    dx, dy = jpos(sl)
    p = pin_at(phi)
    cp = (C[0] + E * math.cos(th * DEG), C[1] + E * math.sin(th * DEG))
    return {"팔": arm_local().rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0)), "팔 핀": sk(p, *ZPIN),
            "바늘": needle_local().rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0)),
            "편심 막대": rod_solid().translate((rod_dx(th), rod_lift(sl), 0.0)),
            "크랭크": crank_local().rotate((0.0, 0.0, th)).translate((C[0], C[1], 0.0)), "크랭크 핀": sk(cp, *ZCP),
            "손잡이 원판": disc_local().rotate((0.0, 0.0, th)).translate((C[0], C[1], 0.0)),
            "받침": slider_solid().translate((dx, dy, 0.0)),
            "기둥 꼬치": sk((XS + dx, Y_LOW + dy), ZPAD[1] - SK_STEM, ZPAD[1]) + sk((XU + dx, Y_UP + dy), ZPAD[1] - SK_STEM, ZPAD[1]),
            "아래 손잡이": pad_local(PAD_R).translate((XS + dx, Y_LOW + dy, 0.0)), "위 단추": pad_local(CAP_R).translate((XU + dx, Y_UP + dy, 0.0))}


ASM = (90.0, 0.0, None)                                  # 조립 자세: 막대가 가운데, 물림


# ═════════════════ 핀과 갭 ═════════════════
def pin_free(h, off, e=0.0):
    """막대가 h 들리고 핀 가운데가 갭 가운데에서 off 옆일 때 핀과 막대 사이 틈(겹치면 음수). e: 윤곽이 통통한 양"""
    g = rod_plan().buffer(e, 16) if e else rod_plan()
    q = Point(O[0] + off, PIN0 - h)
    return (-g.exterior.distance(q) if g.contains(q) else g.distance(q)) - (PR + e)


def pin_gap_full(th, sl, phi):
    p = pin_at(phi)
    g = affinity.translate(rod_plan(), rod_dx(th), rod_lift(sl))
    q = Point(p)
    return (-g.boundary.distance(q) if g.contains(q) else g.distance(q)) - PR


def lowered_phi(th, sl):
    """들어 올렸던 막대를 내리는 동안: 팔은 곧게 늘어졌다가 갭의 벌린 입이 밀면 따라감"""
    if pin_gap_full(th, sl, 0.0) > 0.0:
        return 0.0
    want = arm_engaged(th)
    lo, hi = 0.0, 1.0
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if pin_gap_full(th, sl, m * want) > 0.0 else (m, hi)
    return hi * want


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """덮개 밖에서 손가락이 만나는 것. 덮개 안의 팔, 핀, 막대, 받침 몸, 크랭크 원판, 받침 꼬치는 좁은 창 검사로 대신함"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "덮개": ("fix", fat(plate_plan().union(unary_union([circ(HUB_R + 0.2, C), circ(HUB_R + 0.2, O)] + [circ(K.SKEWER_D / 2 + 0.2, c) for c in post_c()]))), Z1),
            "돌림 원판": ("c", fat(circ(R_DISC, C, 192)), ZF[1]),
            "돌림 손잡이": ("c", fat(circ(KN_R, (C[0] + R_KN, C[1]))), ZKN),
            "바늘과 축 고리": ("n", fat(affinity.translate(unary_union([needle_plan(), circ(K.RING_OD / 2)]), *O)), Z_RING + 4.0),
            "아래 손잡이": ("s", fat(circ(PAD_R, (XS, Y_LOW))), ZPAD[1]),
            "위 단추": ("s", fat(circ(CAP_R, (XU, Y_UP))), ZPAD[1]),
            "아래 기둥": ("s", fat(circ(STEM_R, (XS, Y_LOW))), ZPAD[1]),
            "위 기둥": ("s", fat(circ(STEM_R, (XU, Y_UP))), ZPAD[1])}


def poses2d(th_c, phi, sl):
    """무리마다 (돌린 각, 원점 자리). 윤곽을 세상 좌표로 준 몸은 축 둘레로 돌린 것을 옮겨 줌"""
    def about(c, a):
        co, si = math.cos(a * DEG), math.sin(a * DEG)
        return (a, (c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1]))
    return {"c": about(C, th_c), "n": about(O, phi), "s": (0.0, jpos(sl))}


def path_engaged(t, e):
    return poses2d(t, arm_engaged(t), 0.0)


def path_free(t, e):
    return poses2d(t, 0.0, SL_END)


def path_lift(t, e, s):
    return poses2d(s, arm_engaged(s) if jpos(t)[1] < 8.0 else 0.0, t)


def path_needle(t, e):
    return poses2d(90.0, t, SL_END)


def pinch_paths():
    kn = (C[0] + R_KN, C[1])
    tip = (O[0], O[1] - NEEDLE - 5.0)
    return [X.Path("물린 채 돌림 손잡이 한 바퀴", path_engaged, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 원판과 바늘뿐"),
            X.Path("분리한 채 돌림 손잡이 한 바퀴", path_free, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 원판뿐"),
            X.Path("아래 손잡이를 올려 걸고 내리기", path_lift, 0.0, SL_END, "swing", hand=[("s", (XS, Y_LOW))], same="덮개 홈을 따라가는 길이라 윤곽 오차에 안 바뀜", hold=(0.0, 360.0, 5, "크랭크 각")),
            X.Path("바늘을 손으로 흔들기(분리)", path_needle, -8.0, 8.0, "swing", hand=[("n", tip)], same="바늘은 제 축에서 돌기만 함")]


def finger_solids(path, t, e):
    if path.startswith("물린"):
        s = (t % 360.0, 0.0, None)
    elif path.startswith("분리"):
        s = (t % 360.0, SL_END, 0.0)
    elif path.startswith("바늘"):
        s = (90.0, SL_END, t)
    else:
        a = float(path.split("크랭크 각 ")[1].rstrip(")"))
        s = (a, t, None if jpos(t)[1] < 8.0 else 0.0)
    return [*statics().values(), *movers(s).values()]


@lru_cache(None)
def nip():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    why = "덮개의 통 속에서 도는 틈 0.2 mm 는 윤곽 오차 0.3 안"
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"n": ends, "s": ends}, no_play={"c": why}, rules=True, confirm=X.no_finger(finger_solids))


def window_probe():
    """창마다 손가락 끝(가는 손가락이 눌린 지름 7.5 에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄"""
    w = unary_union(windows()).buffer(0.3, 16)
    plate = K.prism(cover_outer().difference(w), Z0, Z1)
    r = 7.5 / 2 - 0.3
    ball = mf.Manifold.sphere(r, 24)
    deep, n = 99.0, 0
    for g in windows():
        x0, y0, x1, y1 = g.bounds
        for x in np.arange(x0 + 3.0, x1 - 2.9, 4.0):
            n += 1
            z = Z1 + r + 0.1
            while z > ZR[0] and X.hit(ball.translate((float(x), (y0 + y1) / 2, z - 0.2)), plate) < 1e-3:
                z -= 0.2
            deep = min(deep, z - r)
    return float(deep), n


def slot_probe():
    """ㄱ자 홈 길을 따라 같은 공을 앞에서 밀어 넣어 가장 깊이 가는 z(기둥이 없다고 보고, 홈은 0.3 mm 크게 뚫린 것으로 봄)"""
    plate = K.prism(cover_outer().difference(unary_union([j_slot(*c).buffer(0.3, 16) for c in STEMS])), Z0, Z1)
    r = 7.5 / 2 - 0.3
    ball = mf.Manifold.sphere(r, 24)
    deep, n = 99.0, 0
    for c in STEMS:
        line = j_path(*c)
        for d in np.arange(0.0, line.length + 0.01, 0.5):
            q = line.interpolate(float(d))
            for off in ((0.0, 0.0), (0.8, 0.8), (-0.8, 0.8), (0.8, -0.8), (-0.8, -0.8)):
                x, y = q.x + off[0], q.y + off[1]
                n += 1
                z = Z1 + r + 0.1
                while z > ZR[0] and X.hit(ball.translate((x, y, z - 0.2)), plate) < 1e-3:
                    z -= 0.2
                deep = min(deep, z - r)
    return float(deep), n


# ═════════════════ 힘과 응력 ═════════════════
F_PIN = X.HOLD * (NEEDLE + 5.0) / LA                     # 바늘 끝을 50 으로 붙들고 돌릴 때 두 핀이 받는 힘


def z_round(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def stress_rows():
    H = X.HOLD
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    stem_m = H * (ZPAD[1] - ZSHO)
    return [
        (f"팔 핀 꼬치(바늘을 붙들고 돌릴 때 {F_PIN:.0f} 뉴턴)", F_PIN * ((ZR[0] + ZR[1]) / 2 - ZA[1]) / zsk, X.LIM_SK),
        ("크랭크 핀 꼬치(같은 힘)", F_PIN * (ZC0 - (ZR[0] + ZR[1]) / 2) / zsk, X.LIM_SK),
        ("돌림 손잡이 기둥 뿌리(층 사이)", H * (ZKN - ZF[1]) / z_round(2 * KN_R), X.LIM_X),
        ("크랭크 육각 돌기 뿌리(층 사이)", H * (ZKN - ZF[0]) / z_round(HEX), X.LIM_X),
        ("팔 통의 육각 돌기 뿌리(층 사이, 바늘을 밀 때)", H * (ZF[1] - ZF[0]) / z_round(HEX, K.TURN_D), X.LIM_X),
        ("바늘(옆으로 밀 때 눕힌 판 굽힘)", H * (NEEDLE - 10.0) / ((ZF[1] - ZF[0]) * NEEDLE_W ** 2 / 6), X.LIM_P),
        ("받침 기둥 꼬치(아래 손잡이 앞 끝을 밀 때)", stem_m / zsk, X.LIM_SK),
        ("받침 기둥 밑동(층 사이, 같은 힘)", H * (ZPAD[1] - ZR[1]) / z_round(2 * SHO_R, K.FIT_D), X.LIM_X),
        ("받침 몸(두 기둥 사이 굽힘)", H * (Y_UP - Y_LOW) / 4 / ((ZR[1] - ZR[0]) * 16.0 ** 2 / 6), X.LIM_P),
        ("덮개 홈 옆벽(기둥이 누름)", H / (2 * STEM_R * (Z1 - Z0)), X.LIM_P),
        ("팔 축 꼬치(뒤판과 덮개가 두 곳에서 받침, 바늘 앞을 밀 때)", H * (ZF[1] - Z1) / zsk, X.LIM_SK),
        ("팔(바늘을 붙든 힘이 핀에 걸림, 눕힌 판 굽힘)", F_PIN * LA / ((ZA[1] - ZA[0]) * ARM_W ** 2 / 6), X.LIM_P),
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
    dict(file="186-cover.stl", label="덮개(창, ㄱ자 홈, 벽, 크랭크 통 한 몸)", count=1, make=lambda: flat_make(flip(cover())), pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 20퍼센트"),
    dict(file="186-arm.stl", label="팔", count=1, make=lambda: flat_make(arm_local()), pose="납작한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="186-rod.stl", label="편심 막대", count=1, make=lambda: flat_make(rod_solid()), pose="눕혀 뽑아요. 벽 4겹, 채움 50퍼센트, 눈에 띄는 색"),
    dict(file="186-slider.stl", label="막대 받침(두 기둥 한 몸)", count=1, make=lambda: flat_make(slider_solid()), pose="납작한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="186-crank.stl", label="크랭크", count=1, make=lambda: flat_make(flip(crank_local())), pose="육각 돌기를 바닥에 놓고 원판이 위로 가게 뽑아요(서포트 없이). 벽 6겹, 채움 100퍼센트"),
    dict(file="186-disc.stl", label="돌림 손잡이 원판", count=1, make=lambda: flat_make(disc_local()), pose="납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="186-needle.stl", label="바늘(팔이 어디를 향하는지 보임)", count=1, make=lambda: flat_make(needle_local()), pose="눕혀 뽑아요. 채움 100퍼센트, 빨간색"),
    dict(file="186-pad.stl", label="아래 손잡이", count=1, make=lambda: flat_make(pad_local(PAD_R)), pose="눕혀 뽑아요. 벽 6겹, 채움 100퍼센트, 눈에 띄는 색"),
    dict(file="186-cap.stl", label="위 멈춤 단추", count=1, make=lambda: flat_make(pad_local(CAP_R)), pose="눕혀 뽑아요. 채움 100퍼센트"),
]
SKEWERS = [
    dict(len=SK_POST, count=8, use="덮개를 뒤판에", at=list(H_POST)),
    dict(len=SK_O, count=1, use="팔의 흔들 축", at=[H_O]),
    dict(len=SK_REST, count=1, use="막대 왼쪽 받침", at=[H_REST]),
    dict(len=SK_PIN, count=2, use="팔 핀과 크랭크 핀(부품 구멍에 눌러 끼움)", at=[]),
    dict(len=SK_STEM, count=2, use="받침의 두 기둥(받침과 손잡이에 눌러 끼움)", at=[]),
]
RINGS = {4: 2, 2: 1}
BUY = []


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="돌림 손잡이를 돌리면 편심 핀이 막대를 좌우로 밀고 당겨요. 막대 끝의 아래로 열린 홈이 팔의 핀을 물고 있어서 팔도 함께 흔들려요. "
              "아래 손잡이를 올려 덮개 홈 끝의 노치 a 에 걸면 막대가 들려 핀이 홈에서 빠져요. 그러면 손잡이를 돌려도 막대만 오가고 팔은 멈춰 있어요.",
    steps=[
        f"꼬치를 {SK_POST} mm 8개, {SK_O} mm 1개, {SK_REST} mm 1개, {SK_STEM} mm 2개, {SK_PIN} mm 2개로 잘라 끝을 사포로 다듬고, 4 mm 고리 2개와 2 mm 고리 1개를 뽑아 둬요.",
        f"{SK_REST} mm 꼬치 1개를 {H_REST} 구멍에 끝까지 꽂고, 4 mm 고리와 2 mm 고리를 차례로 끼워요.",
        f"{SK_PIN} mm 꼬치 1개를 팔 아래 구멍에 뒤 끝이 맞게 눌러 끼워 팔 핀을 만들어요. {SK_O} mm 꼬치 1개를 {H_O} 구멍에 끝까지 꽂고 팔을 통이 앞으로 오게 걸어요.",
        "편심 막대의 오른쪽 홈을 팔 핀 위에 얹고, 왼쪽은 받침 꼬치 위에 올려요.",
        f"책상에서 덮개 뒤에 크랭크(통이 왼쪽 큰 구멍으로)와 막대 받침을 넣어요. {SK_STEM} mm 꼬치 2개를 ㄱ자 홈 앞에서 받침 구멍에 덮개 앞으로 3 mm 남게 끼우고, 그 끝에 아래 손잡이와 위 단추를 눌러 끼워요. 돌림 손잡이 원판도 앞에서 눌러 끼워요. 남은 {SK_PIN} mm 꼬치는 크랭크 뒤 구멍에 눌러 끼워요.",
        f"덮개를 뒤판에 대면서 크랭크 핀을 막대의 세로 홈에 넣고 받침이 막대 아래로 가게 해요. {SK_POST} mm 꼬치 8개를 {', '.join(H_POST)} 구멍에 끝까지 꽂아요.",
        "팔 통의 육각 돌기에 바늘을 아래로 향하게 끼우고 4 mm 고리를 눌러 끼워요.",
        "돌림 손잡이를 돌려 바늘이 흔들리는지 봐요. 아래 손잡이를 위로 올려 오른쪽으로 밀고 살짝 내려 홈 끝의 턱(노치 a)에 걸어요. 다시 돌리면 막대만 움직여요. 풀 때는 살짝 올려 왼쪽으로 밀고 내려요.",
    ],
    ask=["막대가 들리면 왜 팔이 멈출까요?",
         "손잡이를 걸어 둔 채 돌림 손잡이를 계속 돌리면 무엇이 움직이고 무엇이 멈춰 있을까요?",
         "홈의 아래쪽을 넓게 벌려 둔 까닭은 무엇일까요?"],
    simplify=[
        "원본의 막대 위 레버와 턱 대신, 덮개의 ㄱ자 홈을 따라 올라가는 받침이 막대를 아래에서 들어요. 손가락이 끼지 않게 하려고 바꿨어요.",
        "원본의 스프링 대신, 받침이 제 무게로 노치에 내려앉아 걸려요.",
        "원본의 편심 원판과 띠쇠 대신, 크랭크 핀이 막대의 세로 홈을 밀어요.",
        "원본에서 막대를 앞에서 가리는 덮개는 없어요. 여기서는 손가락이 끼지 않게 좁은 창 덮개를 씌웠어요.",
        "팔은 덮개 속에 있고, 앞의 빨간 바늘이 팔과 똑같이 움직여요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 손잡이 원판과 단추를 앞으로 세게 잡아당기면 빠질 수 있어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def pin(s):
        p = pin_at(arm_engaged(s[0]) if s[2] is None else s[2])
        return [np.array((p[0] + a, p[1] + b, ZPIN[1] + 0.05)) for a in (-1.5, 0.0, 1.5) for b in (-1.5, 0.0, 1.5)]

    def gab(s):
        x, y = O[0] + rod_dx(s[0]), YR + rod_lift(s[1])
        return [np.array((x + a, y + b, ZR[1] + 0.05)) for a in (-7.0, -5.0, 5.0, 7.0) for b in (-1.0, 1.0, 3.0, 5.0)]

    def rod(s):
        return [np.array((x + rod_dx(s[0]), YR + b + rod_lift(s[1]), ZR[1] + 0.05)) for x in np.arange(-44.0, 44.0, 5.0) for b in (-4.0, 0.0, 4.0, 6.5)]

    def needle(s):
        a = (arm_engaged(s[0]) if s[2] is None else s[2]) * DEG
        return [np.array((O[0] + r * math.sin(a), O[1] - r * math.cos(a), ZF[1] + 0.05)) for r in (20.0, 25.0, 30.0, 35.0)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.8, 6.4), (0.0, 1.75, 0.0), (-10.0, 105.0, 10.0), 50.0)
    poses = [(float(t), sl, None if sl == 0.0 else 0.0) for sl in (0.0, SL_END) for t in (0.0, 90.0, 180.0, 270.0)]
    return X.seen({"바늘": needle, "팔 핀": pin, "갭 둘레": gab, "편심 막대": rod}, solids, poses, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_O, H_REST, *H_POST]
    rows.add("자리: 꼬치가 뒤판 구멍에, 덮개가 뒤판 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in holes)
             and COV[0] >= K.BOARD_X[0] and COV[2] <= K.BOARD_X[1] and COV[1] >= K.BASE_TOP and COV[3] <= K.BOARD_Y[1], f"팔 축 {H_O}, 막대 받침 {H_REST}, 덮개 꼬치 {', '.join(H_POST)}")
    ths = [float(v) for v in np.linspace(0.0, 360.0, 73)]
    # 요점
    held = [pin_gap_full(t, 0.0, arm_engaged(t)) for t in ths]
    catch = min(min(pin_free(0.0, s * 1.2, e) for s in (-1, 1)) for e in (0.0, -0.3))
    swing = max(arm_engaged(t) for t in ths) - min(arm_engaged(t) for t in ths)
    rows.add("요점 1: 물렸을 때 핀이 갭 속에 있어 막대를 따라 팔이 흔들림", min(held) >= 0.0 and catch < 0.0 and swing > 10.0,
             f"한 바퀴 핀과 갭 틈 {min(held):.2f} 이상, 핀이 1.2 mm 어긋나면 갭 벽에 닿음. 막대 행정 {2 * E:g} mm, 팔 흔들림 {swing:.1f}도")
    free = min(pin_gap_full(t, SL_END, p) for t in ths for p in (arm_engaged(0.0), 0.0, arm_engaged(180.0)))
    rows.add("요점 2: 노치에 걸면 핀이 갭에서 빠져 막대만 오가고 팔은 멈춤", free > 0.5,
             f"막대가 {rod_lift(SL_END):g} mm 들림. 팔이 어느 자리에 있든 핀 위 틈 {free:.2f} mm 이상")
    need = E                                             # 곧게 늘어진 팔 핀과 갭 가운데의 가장 큰 어긋남
    half = MOUTH - PR - 0.3
    low = [pin_gap_full(t, sl, lowered_phi(t, sl)) for t in ths[::3] for sl in np.linspace(SL_END, 0.0, 31)]
    rows.add("다시 물림: 어느 크랭크 자리에서 내려도 벌린 입이 핀을 잡아 갭에 들임", half >= need and min(low) > -0.05,
             f"입 반폭 {MOUTH:g} 에서 핀 반지름을 뺀 {half:.1f} mm 가 곧게 늘어진 팔과 막대의 가장 큰 어긋남 {need:.1f} mm 이상. 내리는 길의 가장 작은 틈 {min(low):.2f} mm")
    # 노치
    slot = j_slot(XS, Y_LOW)
    n_y = Y_LOW + UP - DROP
    blocked = [x for x in np.linspace(XS, XS + SHIFT, 45) if not circ(STEM_R, (float(x), n_y), 64).within(slot.buffer(0.01))]
    ok_path = all(circ(STEM_R, (XS + jpos(float(v))[0], Y_LOW + jpos(float(v))[1]), 64).within(slot.buffer(0.01)) for v in np.linspace(0, SL_END, 121))
    rows.add("노치 a: 받침이 ㄱ자 홈을 끝까지 가고, 걸린 높이에서 옆으로 밀어서는 안 빠짐(올려야 풀림)", ok_path and len(blocked) > 0,
             f"올림 {UP:g}, 옆 {SHIFT:g}, 내려앉음 {DROP:g} mm. 노치 높이에서 옆으로 가면 {len(blocked)}/45 자리에서 홈 사이 살에 막힘")
    # 비스듬한 두 기둥은 노치 모서리에서 조금 기울 수 있음: 가장 크게 기운 채(아래 기둥 둘레로 왼쪽이 내려감) 막대까지 함께 돌려 봄
    tilt = tilt_max()
    nom = (XS + SHIFT, Y_LOW + UP - DROP)                # 노치 바닥에 앉은 아래 기둥 자리
    gap, clash, states = 99.0, 0.0, []
    for i in range(1, int(tilt * 10) + 1):
        t = i / 10
        both = tilt_place(t)
        if both is None:
            continue
        near = both.intersection(Point(nom).buffer(1.2, 16))      # 노치에 앉은 자리 둘레만(옆으로 가다 걸친 자리는 손이 잡고 있음)
        if near.is_empty:
            continue
        states.append((t, near.representative_point()))
    # 막대는 받침과 한 몸이 아님: 크랭크 핀(세로 홈)이 옆 자리를 잡고, 받침 윗면에 얹혀 같이 기움
    dx, dy = jpos(SL_END)
    for t, q1 in states[::3] + states[-1:]:
        turn = lambda q: q.translate((-nom[0], -nom[1], 0.0)).rotate((0.0, 0.0, t)).translate((q1.x, q1.y, 0.0))
        tab = affinity.translate(affinity.rotate(affinity.translate(slider_plan(), dx, dy), t, origin=nom), q1.x - nom[0], q1.y - nom[1])
        for thc in range(0, 360, 45):
            m = movers((float(thc), SL_END, 0.0))
            sli_t = turn(m["받침"])
            p0 = (C[0] + E * math.cos(thc * DEG), C[1] + E * math.sin(thc * DEG))
            rod2d = affinity.rotate(affinity.translate(rod_plan(), rod_dx(thc), rod_lift(SL_END)), t, origin=p0)
            lo, hi = -12.0, 12.0                          # 받침 윗면에 닿을 때까지 위아래로 옮김
            for _ in range(30):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if affinity.translate(rod2d, 0.0, mid).intersection(tab).area > 0.05 else (lo, mid)
            rod_t = (m["편심 막대"].translate((-p0[0], -p0[1], 0.0)).rotate((0.0, 0.0, t))
                     .translate((p0[0], p0[1] + hi, 0.0)))
            for other in (m["팔 핀"], m["팔"]):
                clash = max(clash, X.hit(rod_t, other))
            clash = max(clash, X.hit(rod_t, cover()), X.hit(sli_t, cover()))
            gap = min(gap, rod_t.min_gap(m["팔 핀"], 20.0))
    rows.add("노치에서 받침이 기울어도 팔 핀에서 떨어져 있고 걸리지 않음: 노치 바닥 둘레 1.2 mm 안에서 설 수 있는 기운 자세 모두 핀 틈 1.0 이상, 겹침 1 세제곱 mm 아래(홈 모서리를 다각형으로 그린 만큼)",
             gap >= 1.0 and clash <= 1.0, f"가장 큰 기움 {tilt:.1f}도, 노치의 기운 자세 {len(states)}가지(0.1도 걸음), 막대와 팔 핀 틈 가장 작게 {gap:.2f} mm, 겹침 {clash:.4f} 세제곱 mm")
    # 막대와 받침의 무게
    x_com = rod_plan().centroid.x
    sup = (TAB_X[0] + E, TAB_X[1] - E), (TAB_X[0] + SHIFT + E, TAB_X[1] + SHIFT - E)
    rows.add("막대가 제 무게로 안 기울어짐: 무게중심이 두 받침 사이(내려졌을 때)와 받침 윗면 위(들렸을 때)",
             REST[0] + E + 1.0 <= x_com <= O[0] - E - 1.0 and all(a <= x_com <= b for a, b in sup),
             f"무게중심 x {x_com:.1f}, 받침 꼬치 {REST[0]:g} 와 팔 핀 {O[0]:g}, 받침 윗면 {TAB_X[0]:g}에서 {TAB_X[1]:g}(노치에서는 {SHIFT:g} 오른쪽)")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2) + ["window_probe()", "slot_probe()"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(덮개 밖: 뒤판, 바닥판, 덮개, 돌림 원판과 손잡이, 바늘, 아래 손잡이, 위 단추, ㄱ자 홈 속 두 기둥 꼬치. 덮개 안은 창 검사)")
    deep, npt = J["window_probe()"]
    inner = max(ZR[1], ZPIN[1], ZC1)
    wmax = max(g.buffer(-SLOT_W / 2 - 0.05).area for g in windows())
    sdeep, spt = J["slot_probe()"]
    rows.add("덮개 안으로 손가락이 못 듦: 창에 밀어 넣어도 움직이는 것에 못 닿고, ㄱ자 홈은 눌린 손가락(지름 7.5)이 덮개 앞판을 못 지나감", deep > inner + 3.0 and wmax < 1e-6 and 2 * SLOT_R < 7.5 and sdeep > Z0,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 가는 손가락 끝이 창 {npt}자리에서 가장 깊이 z {deep:.1f}(움직이는 것 맨 앞 z {inner:g}). ㄱ자 홈 폭 {2 * SLOT_R:g} mm, 홈 길 {spt}자리에서 눌린 손가락 끝이 가장 깊이 z {sdeep:.2f}(덮개 앞판 z {Z0:g}에서 {Z1:g})")
    rows.stress(stress_rows(), note="바늘 끝을 한 손 50 뉴턴으로 붙들고 돌리는 힘과 손잡이를 옆으로 50 뉴턴 미는 힘")
    foot = box(*COV)
    top = lambda c, r, z: [(c[0] + r * a, c[1] + r * b, z) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]     # noqa: E731
    pull = X.anchor_pull(foot, post_c(), {"돌림 손잡이": top(C, R_KN, ZKN), "아래 손잡이": [(XS, Y_LOW, ZPAD[1]), (XS + SHIFT, Y_LOW + UP, ZPAD[1])]})
    # 앞으로 곧게 당기는 것은 참고 줄, 여기서는 옆과 비스듬한 쪽 모두(26방향)
    rows.pegs(pull, len(H_POST))
    poses = [(t, 0.0, None) for t in ths[::2]] + [(t, SL_END, p) for t in ths[::2] for p in (arm_engaged(0.0), 0.0, arm_engaged(180.0))]
    poses += [(t, float(sl), None) for t in (0.0, 90.0, 180.0, 270.0) for sl in np.linspace(0, 7.0, 8)]
    poses += [(t, float(sl), lowered_phi(t, float(sl))) for t in (0.0, 45.0, 90.0, 135.0, 180.0, 270.0) for sl in np.linspace(0, SL_END, 31)]
    v, who, n = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(물려 돌릴 때, 분리해 돌릴 때, 올리고 내릴 때)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    z = (0, 0, 1)
    sub = m["크랭크"] + m["크랭크 핀"] + m["받침"] + m["기둥 꼬치"] + m["손잡이 원판"] + m["아래 손잡이"] + m["위 단추"] + S0["덮개"]
    order = [("받침 꼬치", S0["받침 꼬치"], z, 30.0), ("고리 4", S0["받침 고리 4"], z, 20.0), ("고리 2", S0["받침 고리 2"], z, 20.0), ("팔 축 꼬치", S0["팔 축 꼬치"], z, 50.0),
             ("팔", m["팔"] + m["팔 핀"], z, 45.0), ("편심 막대", m["편심 막대"], z, 45.0), ("덮개 묶음", sub, z, 45.0),
             *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 35.0) for h in H_POST), ("바늘", m["바늘"], z, 20.0), ("팔 축 고리", S0["팔 축 고리"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"팔 앞(고리)": X.first_stop(m["팔"] + m["바늘"], [S0["팔 축 고리"]], z), "막대 앞(갈비)": X.first_stop(m["편심 막대"], [S0["덮개"]], z),
          "막대 뒤(고리)": X.first_stop(m["편심 막대"], [S0["받침 고리 2"], m["팔"]], (0, 0, -1)), "받침 뒤(단추)": X.first_stop(m["아래 손잡이"] + m["위 단추"], [S0["덮개"]], (0, 0, -1)),
          "크랭크 앞(통)": X.first_stop(m["크랭크"], [S0["덮개"]], z), "크랭크 뒤(원판)": X.first_stop(m["손잡이 원판"], [S0["덮개"]], (0, 0, -1))}
    rows.add("안 빠짐: 고리, 덮개의 갈비와 통, 손잡이 원판과 단추가 막음", all(t < 2.5 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치, 고리, 단추는 마찰로 버팀")
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "손잡이 원판, 단추, 바늘을 앞으로 50 뉴턴으로 잡아당기면 눌러 끼운 육각 돌기와 고리가 빠질 수 있음(부러지거나 끼는 일은 아님)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 합이 300 세제곱 cm 아래", sum(vol.values()) < 300, f"합 {sum(vol.values()):.0f}: " + ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    rows.add("꼬치 길이 5 mm 단위, 고리 속까지 닿음", all(q["len"] % 5 == 0 for q in SKEWERS) and -K.BOARD_T + SK_O >= Z_RING + 3.0 and -K.BOARD_T + SK_REST >= ZR[1] and -K.BOARD_T + SK_POST <= Z1 and ZR[0] <= ZPAD[1] - SK_STEM < ZR[1],
             f"덮개 {SK_POST} mm(끝 {-K.BOARD_T + SK_POST}), 팔 축 {SK_O} mm(끝 {-K.BOARD_T + SK_O}, 고리 {Z_RING}에서), 받침 {SK_REST} mm(끝 {-K.BOARD_T + SK_REST}), 받침 기둥 {SK_STEM} mm 2개(끝 {ZPAD[1]:g}, 뒤 {ZPAD[1] - SK_STEM:g}), 핀 {SK_PIN} mm 2개")
    used = sum(q["count"] for q in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == 14 and 5 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 개수와 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {named ^ set(holes)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"cover": ("#dbeafe", "#1e3a8a"), "rod": ("#f59e0b", "#92400e"), "arm": ("#94a3b8", "#334155"), "slider": ("#4f86c6", "#1e3a5f"),
       "disc": ("#cbd5e1", "#475569"), "needle": ("#dc4a3a", "#7f1d1d"), "pad": ("#16a34a", "#14532d"), "ring": ("#dbe3ec", "#64748b"), "crank": ("#e8c25a", "#8a6a1a")}


def front(s):
    th, sl, phi = s
    phi = arm_engaged(th) if phi is None else phi
    dx, dy = jpos(sl)
    atO = lambda g: affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *O)          # noqa: E731
    arm = arm_plan()
    return {"arm": atO(arm), "pin": circ(PR, pin_at(phi)), "rod": affinity.translate(rod_plan(), rod_dx(th), rod_lift(sl)),
            "slider": affinity.translate(slider_plan(), dx, dy), "needle": atO(needle_plan()),
            "disc": affinity.translate(circ(R_DISC).difference(hexa()), *C), "knob": circ(KN_R, (C[0] + R_KN * math.cos(th * DEG), C[1] + R_KN * math.sin(th * DEG))),
            "pad": circ(PAD_R, (XS + dx, Y_LOW + dy)), "cap": circ(CAP_R, (XU + dx, Y_UP + dy)), "cover": plate_plan(),
            "crank": circ(CR_R, C), "cpin": circ(PR, (C[0] + E * math.cos(th * DEG), C[1] + E * math.sin(th * DEG)))}


def ring_2d(h):
    return circ(K.RING_OD / 2, K.hole(h)).difference(circ(K.SKEWER_D / 2, K.hole(h)))


def draw_assembly():
    f = K.Fig(1900, 820)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(덮개를 비치게 그림)", "h", "start", px=True)
    f.text(20, 52, "왼쪽: 막대가 핀을 물고 팔을 흔듦. 오른쪽: 손잡이를 노치 a 에 걸어 막대를 들면 팔은 멈춤", "s", "start", px=True)
    for cx, s, cap in ((560, (90.0, 0.0, None), "물림"), (1420, (45.0, SL_END, 0.0), "분리(노치 a)")):
        f.at(cx, 780, 3.2)
        f.board()
        f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        g = front(s)
        f.path(g["arm"], *COL["arm"], 1.0)
        f.path(g["slider"], *COL["slider"], 1.0)
        f.path(g["rod"], *COL["rod"], 1.0)
        f.path(g["pin"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["crank"], *COL["crank"], 1.0)
        f.path(g["cpin"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["cover"], *COL["cover"], 1.0, 0.28)
        f.path(g["disc"], *COL["disc"], 1.0, 0.45)
        f.path(g["knob"], *COL["disc"], 1.0)
        for k, col in (("needle", "needle"), ("pad", "pad"), ("cap", "pad")):
            f.path(g[k], *COL[col], 1.0)
        for h in (*H_POST, H_O):
            f.skewer_end(*K.hole(h), name="")
        f.path(ring_2d(H_O), *COL["ring"], 1.0)
        for h in H_POST:
            f.text(K.hole(h)[0], K.hole(h)[1] + 6.5, h, "hn")
        f.text(O[0] - 12, O[1] + 3, H_O, "hn")
        f.text(REST[0], REST[1] - 8, H_REST, "hn")
        f.text(0, 188, cap, "t")
    f.at(560, 780, 3.2)
    f.label(C[0] - 12, C[1] + 8, -122, 150, "돌림 손잡이", "end", "s")
    f.label(30, YR + 4, 78, YR - 8, "편심 막대(갭)", "start", "s")
    f.label(O[0] + 2, O[1] - 24, 78, 150, "바늘(팔과 함께)", "start", "s")
    f.label(XS + 8, Y_LOW, 78, 40, "아래 손잡이", "start", "s")
    f.label(XS + SHIFT + 1.5, Y_LOW + UP - 1.0, 78, 72, "노치 a", "start", "s")
    f.arc_arrow(C[0], C[1], 30.0, 40.0, 140.0)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1250)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.2
    at = dict(cover=(300, 360), rod=(850, 220), slider=(1230, 280), arm=(1480, 300), crank=(700, 560), disc=(920, 620), needle=(1140, 620), pad=(1330, 620), cap=(1480, 620))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 24, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 30, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_POST} mm 8개, {SK_O} mm 1개, {SK_REST} mm 1개, {SK_STEM} mm 2개, {SK_PIN} mm 2개.", "멈춤 고리 4 mm 2개, 2 mm 1개(공통 파일). 사서 더할 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    rest = [ring_2d(H_REST)]
    arm = [g["arm"].difference(g["pin"])]
    rod = [g["rod"]]
    cov = [g["cover"]]
    sub = [g["cover"], g["disc"], g["knob"], g["pad"], g["cap"]]
    need = [g["needle"], ring_2d(H_O)]
    old1 = rest
    old2 = [*old1, *arm]
    old3 = [*old2, *rod]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=rest, sk=[H_REST]),
        dict(cap=T[2], old=old1, new=arm, sk=[H_O], sk_old=[H_REST]),
        dict(cap=T[3], old=old2, new=rod, sk_old=[H_REST, H_O]),
        dict(cap=T[4], new=sub, old=[]),
        dict(cap=T[5], old=old3, new=cov, sk=list(H_POST), sk_old=[H_REST, H_O]),
        dict(cap=T[6], old=[*old3, *sub], new=need, sk_old=[H_REST, H_O, *H_POST]),
        dict(cap=T[7], old=[*sub, *need], sk_old=[H_O, *H_POST], spin=[(C[0], C[1], 30.0, 40.0, 140.0)], arrows=[(XS, Y_LOW + 14, XS, Y_LOW + 30)]),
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
    sk_ = lambda n_, at, solid: dict(kind="skewer", len=n_, at=at, solid=solid)       # noqa: E731
    rg = lambda t_, solid: dict(kind="ring", t=t_, solid=solid)                       # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_REST, H_REST, S_["받침 꼬치"]), rg(4, S_["받침 고리 4"]), rg(2, S_["받침 고리 2"])]),
        dict(text=T[2], add=[sk_(SK_O, H_O, S_["팔 축 꼬치"]), pr("arm", m["팔"]), sk_(SK_PIN, "팔 핀", m["팔 핀"])]),
        dict(text=T[3], add=[pr("rod", m["편심 막대"])]),
        dict(text=T[4], add=[pr("crank", m["크랭크"]), pr("slider", m["받침"]), pr("cover", S_["덮개"]), pr("disc", m["손잡이 원판"]), pr("pad", m["아래 손잡이"]), pr("cap", m["위 단추"]),
                             sk_(SK_STEM, "아래 기둥", sk((XS, Y_LOW), ZPAD[1] - SK_STEM, ZPAD[1])), sk_(SK_STEM, "위 기둥", sk((XU, Y_UP), ZPAD[1] - SK_STEM, ZPAD[1])), sk_(SK_PIN, "크랭크 핀", m["크랭크 핀"])]),
        dict(text=T[5], add=[sk_(SK_POST, h, S_[f"덮개 꼬치 {h}"]) for h in H_POST]),
        dict(text=T[6], add=[pr("needle", m["바늘"]), rg(4, S_["팔 축 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
