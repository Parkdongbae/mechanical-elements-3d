# 188 분리 장치 변형 2 — 출력만으로 만들기(구멍판, 세운 뒤판 정면)
# 돌림 손잡이(편심 5.5 mm 의 핀)가 편심 막대를 좌우로 11 mm 오가게 하고, 막대 오른쪽 끝의 아래로 열린 홈(갭)이 팔의 핀을 물어 팔을 흔들어요.
# 길게 휜 고리 손잡이를 당기면 한 몸인 짧은 팔(덮개 속, 막대 아래)이 돌아 핀으로 막대를 밀어 올려요. 막대는 왼쪽 받침 꼬치를 축으로 들려 갭이 팔 핀에서 빠져요.
# 짧은 팔의 핀이 꼭대기를 조금 넘은 데서 덮개 속 턱에 닿아 멈추므로 손을 놓아도 빠진 채로 있어요.
# 설계표(docs/mm507-sheets/188.md)의 「막대 위 받침에 걸린 레버의 짧은 팔이 핀을 위에서 누름」 대신, 뒤판 꼬치에 단 레버가 막대를 아래에서 들어요
#   (186 에서 막대 위 레버 꼴은 끼임 셈을 크게 넘었고, 돌기만 하는 레버는 덮개에 홈을 안 내도 돼요). 원본의 노치 a 는 상대 걸쇠가 판화에 없어 표시만 해요.
# 덮개(폭 6 창) 안의 팔, 막대, 짧은 팔, 크랭크 원판은 손가락이 못 닿아 끼임 몸에서 빼고 창 검사로 대신해요(n186 의 꼴).
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. th: 크랭크 각, ps: 손잡이를 당긴 각(시계 방향, 0 = 물림).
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

NO = 188
NAME = "분리 장치 변형 2"
MODEL = "m188"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O = "R15"                                              # 팔의 흔들 축
H_REST = "G9"                                            # 막대 왼쪽을 받치는 꼬치(막대가 도는 받침)
H_PIV = "L8"                                             # 손잡이(레버)의 축
H_POST = ["A5", "E5", "H5", "P5", "T5", "A15", "E15", "H15", "M15", "T15"]            # 덮개를 붙드는 꼬치
O, REST, P = K.hole(H_O), K.hole(H_REST), K.hole(H_PIV)  # (70, 160), (-40, 100), (10, 90)
C = (-95.0, 110.0)                                       # 크랭크 축(덮개의 통이 받침. 뒤판에는 꼬치 없음)
E = 5.5                                                  # 편심
PR = K.SKEWER_D / 2                                      # 팔 핀(꼬치 토막)
YR = REST[1] + PR + 7.0                                  # 편심 막대 가운데 높이(내려졌을 때)
PIN0 = YR + 0.35                                         # 팔 핀 높이(팔이 곧게 늘어졌을 때)
LA = O[1] - PIN0                                         # 팔 길이
GAB, MOUTH, JAW = PR + 0.75, 16.0, 11.0                  # 갭 반폭, 아래 벌린 입 반폭, 갭 가운데에서 입 끝까지 깊이
US = C[0] - O[0]                                         # 막대 좌표(원점 = 갭)에서 세로 홈의 x
ROD_END = 20.0                                           # 갭에서 막대 오른쪽 끝까지
ARM_LIM = 7.5                                            # 덮개의 턱이 허락하는 팔의 흔들림(한쪽, 도)
LR, LB0, LB1 = 16.5, 154.0, 80.0                         # 레버의 짧은 팔 길이, 그 핀의 각(물림, 분리)
T_END = LB0 - LB1                                        # 손잡이를 당기는 각 74도
LPIN_R = 4.0                                             # 받침 핀(짧은 팔 끝) 반지름
LUG_L = 301.0                                            # 레버의 멈춤 날개가 향하는 각(물림 자세)
LUG_D, LUG_W, STOP_D, STOP_R = 18.0, 9.0, 16.0, 6.0
STOP_OFF = math.degrees(math.asin((LUG_W / 2 + STOP_R) / STOP_D)) + 0.1

# ═════════════════ 앞뒤 ═════════════════
ZA = (0.8, 5.8)                                          # 팔, 레버의 짧은 팔
ZR = (7.0, 12.0)                                         # 막대
ZPIN = (1.0, 11.0)                                       # 팔 핀(10 mm)
ZCP = (7.0, 17.0)                                        # 크랭크 핀(10 mm)
ZC0, ZC1, ZCH, ZCT = 13.0, 16.0, 19.4, 27.9              # 크랭크 원판 뒤, 원뿔 시작, 통 시작, 통 끝
ZBOSS = 19.6                                             # 덮개 크랭크 통의 뒤 끝
ZSTOP, ZLUG = 17.0, 22.0                                 # 덮개 턱의 뒤 끝, 날개의 앞 끝
Z0, Z1 = 27.0, 30.0                                      # 덮개 앞판
ZF = (30.3, 35.3)                                        # 손잡이 원판, 바늘, 고리 손잡이, 받침대
ZSTUB = 35.3
ZKN = 45.3                                               # 돌림 손잡이 기둥 앞 끝
Z_RING = 35.5
SK_REST, SK_O, SK_POST, SK_PIN = 20, 45, 35, 10
HUB_R, CR_R, HEX = 8.0, 11.0, 12.0
HUB_P, HEX_P = 9.0, 14.0                                 # 레버 통, 육각 돌기(고리 손잡이를 미는 비틀림)
R_DISC, R_KN, KN_R = 20.0, 13.0, 5.0
NEEDLE = 30.0
ARM_W, NEEDLE_W = 15.0, 12.0
STUD_R = 5.0

COV = (-113.0, 55.0, 99.5, 171.5)                         # 덮개 겉 (x0, y0, x1, y1)
WALL_T = 2.4
TIES = (-30.0, 34.0)                                     # 창 사이 세로 살(뒤에 막대를 앞에서 붙드는 갈비)
WIN_Y = tuple(YR - 21.8 + 8.0 * i for i in range(8))        # 창 줄은 막대 높이를 따라감(꼬치가 달라도 같은 자리)
WIN_X = (-107.0, 93.0)
SLOT_W = 5.96                                            # 창 사이 살이 2 mm 아래로 내려가지 않게(줄 간격 8)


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


def hexa(across=HEX, extra=0.0):
    return K.hex_shape(0.0, 0.0, across + extra)


def polar(c, r, a):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot2(p, a):
    co, si = math.cos(a * DEG), math.sin(a * DEG)
    return (co * p[0] - si * p[1], si * p[0] + co * p[1])


# ═════════════════ 움직임 ═════════════════
def lpin(ps):
    """받침 핀(짧은 팔 끝)의 자리"""
    return polar(P, LR, LB0 - ps)


@lru_cache(None)
def rod_alpha(ps):
    """막대가 받침 꼬치를 축으로 들린 각(도): 아랫면이 받침 꼬치와 받침 핀에 함께 닿는 각. 받침 핀이 아랫면보다 낮으면 0"""
    q = lpin(ps)
    dX, dY = q[0] - REST[0], q[1] - REST[1]
    a = math.acos((PR - LPIN_R) / math.hypot(dX, dY)) - math.atan2(dX, dY)
    return max(a / DEG, 0.0)


def rod_pose(th, ps):
    """(갭 가운데 T, 막대의 기운 각). 아랫면은 위의 두 받침, x 자리는 크랭크 핀이 세로 홈 가운데 선에 있게"""
    a = rod_alpha(round(float(ps), 6))
    e, n = (math.cos(a * DEG), math.sin(a * DEG)), (-math.sin(a * DEG), math.cos(a * DEG))
    nT = n[0] * REST[0] + n[1] * REST[1] + PR + 7.0
    cp = polar(C, E, th)
    eT = e[0] * cp[0] + e[1] * cp[1] - US
    return (eT * e[0] + nT * n[0], eT * e[1] + nT * n[1]), a


def to_world(g, th, ps):
    T, a = rod_pose(th, ps)
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *T)


def arm_engaged(th):
    return math.degrees(math.asin(E * math.cos(th * DEG) / LA))


def pin_at(phi):
    return (O[0] + LA * math.sin(phi * DEG), O[1] - LA * math.cos(phi * DEG))


# ═════════════════ 평면 윤곽 ═════════════════
def gab_cut():
    """갭(가운데가 원점): 위는 반원, 곧은 벽 2 mm, 아래는 넓게 벌린 입"""
    seat = unary_union([circ(GAB, n=96), box(-GAB, -2.0, GAB, 0.0)])
    mouth = Polygon([(-GAB, -2.0), (GAB, -2.0), (MOUTH, -JAW), (MOUTH, -40.0), (-MOUTH, -40.0), (-MOUTH, -JAW)])
    return unary_union([seat, mouth])


@lru_cache(None)
def rod_plan():
    """막대(제 좌표: 원점 = 갭 가운데)"""
    yoke = box(US - 7.5, -26.0, US + 7.5, 21.0)
    bar = box(US, -7.0, ROD_END, 8.0)
    jaw = box(-20.0, -JAW, 20.0, -6.0)
    g = unary_union([yoke, bar, jaw]).buffer(1.0, 16).buffer(-1.0, 16)
    slot = LineString([(US, -20.2), (US, 15.5)]).buffer(3.0, 32)
    g = g.difference(unary_union([slot, gab_cut()]))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def arm_plan():
    return unary_union([circ(9.0), LineString([(0, 0), (0, -LA)]).buffer(ARM_W / 2, 32), circ(8.0, (0, -LA))])


def lever_plan():
    """레버의 뒤쪽 짧은 팔(축이 원점, 물림 자세)"""
    q = polar((0.0, 0.0), LR, LB0)
    return unary_union([circ(HUB_P - 0.5), LineString([(0, 0), q]).buffer(LPIN_R, 32)])


def lug_plan():
    return LineString([(0, 0), polar((0.0, 0.0), LUG_D, LUG_L)]).buffer(LUG_W / 2, 32)


def arm_lug_plan():
    return LineString([(0, 0), (0.0, -LUG_D)]).buffer(LUG_W / 2, 32)


def catmull(pts, n=12):
    p = [pts[0], *pts, pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = (np.array(p[k], float) for k in (i - 1, i, i + 1, i + 2))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    out.append(tuple(pts[-1]))
    return out


# 고리 손잡이(축이 원점, 물림 자세): 왼쪽 위로 올라 둥글게 말려 돌아와 오르는 가닥을 엇지르고 왼쪽 아래 받침대로 내려옴(판화)
LOOP = [(0.0, 0.0), (-5.0, 14.0), (-12.0, 27.0), (-21.0, 37.0), (-21.0, 46.0), (-12.0, 50.0), (-3.0, 45.0), (-2.0, 36.0), (-9.0, 27.0), (-18.0, 20.0), (-26.0, 17.0)]
TIP = LOOP[-1]
NOTCH = (-16.5, 42.5)                                    # 노치 a 의 작은 이(고리 안쪽, 표시)
HAND = (-21.0, 46.0)                                     # 손이 당기는 자리
_tl = math.hypot(*TIP)
STUD = (TIP[0] - TIP[1] / _tl * (3.75 + STUD_R + 0.3), TIP[1] + TIP[0] / _tl * (3.75 + STUD_R + 0.3))        # 손잡이 끝 바로 아래(반시계 쪽)
STUD_W = (P[0] + STUD[0], P[1] + STUD[1])


def handle_plan():
    line = catmull(LOOP)
    root = LineString(line[:25]).buffer(6.75, 32)        # 첫 두 마디(엇지르는 데까지)는 폭 13.5
    band = LineString(line).buffer(3.75, 32)
    d = np.array((-12.0 - NOTCH[0], 36.0 - NOTCH[1]))
    d = d / np.linalg.norm(d)
    tooth = LineString([tuple(np.array(NOTCH) - 4.0 * d), tuple(np.array(NOTCH) + 1.5 * d)]).buffer(1.8, 16)
    g = unary_union([circ(11.0), root, band, tooth]).buffer(1.0, 16).buffer(-1.0, 16)
    return g.difference(hexa(HEX_P, 0.15))


def windows():
    keep = [circ(14.5, C, 96), circ(12.5, O, 96), circ(HUB_P + 2.6, P, 96), circ(STUD_R + 2.0, STUD_W)]
    keep += [circ(6.5, c) for c in post_c()] + [circ(STOP_R + 1.5, c) for c in stop_c()]
    keep += [box(x - 1.8, 80.0, x + 1.8, 145.0) for x in TIES]
    keep = unary_union(keep)
    out = []
    for y in WIN_Y:
        s = LineString([(WIN_X[0] + SLOT_W / 2, y), (WIN_X[1] - SLOT_W / 2, y)]).buffer(SLOT_W / 2, 16).difference(keep)
        out += [g for g in getattr(s, "geoms", [s]) if g.area > 30.0]
    return out


def cover_outer():
    return box(*COV).buffer(-3.0, 16).buffer(3.0, 16)


def post_c():
    return [K.hole(h) for h in H_POST]


def stop_c():
    """덮개 뒷면의 턱 가운데: 레버 둘(물림, 분리), 팔 둘"""
    return [polar(P, STOP_D, LUG_L + STOP_OFF), polar(P, STOP_D, LUG_L - T_END - STOP_OFF),
            polar(O, STOP_D, 270.0 + ARM_LIM + STOP_OFF), polar(O, STOP_D, 270.0 - ARM_LIM - STOP_OFF)]


@lru_cache(None)
def plate_plan():
    cut = [*windows(), circ(HUB_R + 0.2, C, 128), circ(HUB_R + 0.2, O, 128), circ(HUB_P + 0.2, P, 128), circ(K.FIT_D / 2, STUD_W, 64)]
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
    for c in stop_c():
        m += cyl(STOP_R, ZSTOP, Z0 + 0.01, c)
    for x in TIES:
        m += K.prism(box(x - 1.5, 105.0, x + 1.5, 138.0), 13.0, Z0 + 0.01)
    for c in post_c():                                    # 벽이 꼬치 구멍을 조금 메우므로 마지막에 다시 뚫음
        m -= cyl(K.FIT_D / 2, 0.0, Z1 + 1.0, c, 64)
    return m


@lru_cache(None)
def arm_local():
    """팔(흔들 축이 원점, 곧게 늘어진 자세): 납작한 팔, 멈춤 날개, 앞으로 통과 육각 돌기"""
    m = K.prism(arm_plan().difference(circ(K.FIT_D / 2, (0, -LA), 64)), *ZA)
    m += K.prism(arm_lug_plan(), ZA[0], ZLUG) + cyl(HUB_R, ZA[1] - 0.01, ZF[0])
    m += K.prism(hexa(), ZF[0] - 0.01, ZSTUB)
    return m - cyl(K.TURN_D / 2, 0.0, ZSTUB + 1.0, n=64)


@lru_cache(None)
def lever_local():
    """레버 뒤쪽(축이 원점, 물림 자세): 짧은 팔, 받침 핀, 멈춤 날개, 통, 육각 돌기"""
    q = polar((0.0, 0.0), LR, LB0)
    m = K.prism(lever_plan(), *ZA) + cyl(LPIN_R, ZA[1] - 0.01, ZR[1], q)
    m += K.prism(lug_plan(), ZA[0], ZLUG) + cyl(HUB_P, ZA[0], ZF[0])
    m += K.prism(hexa(HEX_P), ZF[0] - 0.01, ZSTUB)
    return m - cyl(K.TURN_D / 2, 0.0, ZSTUB + 1.0, n=64)


@lru_cache(None)
def handle_local():
    return K.prism(handle_plan(), *ZF)


@lru_cache(None)
def crank_local():
    """크랭크(축이 원점, th = 0 이면 핀이 오른쪽): 뒤 원판, 비탈, 통, 육각 돌기"""
    m = cone(CR_R, CR_R, ZC0, ZC1 + 0.01) + cone(CR_R, HUB_R, ZC1, ZCH) + cone(HUB_R, HUB_R, ZCH - 0.01, ZCT)
    m += cone(HUB_R, HEX / 2, ZCT, ZF[0]) + K.prism(hexa(), ZF[0] - 0.01, ZSTUB)
    return m - cyl(K.FIT_D / 2, ZC0 - 1.0, ZC0 + 4.0, (E, 0.0), 64)


@lru_cache(None)
def disc_local():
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


def stud_local():
    return K.prism(circ(STUD_R, n=128).difference(circ(K.FIT_D / 2, n=96)), *ZF)


# ═════════════════ 서 있는 것, 움직이는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침 꼬치": sk(REST, -K.BOARD_T, -K.BOARD_T + SK_REST), "받침 고리 4": ring(REST, 0.0, 4.0), "받침 고리 2": ring(REST, 4.0, 2.0),
         "팔 축 꼬치": sk(O, -K.BOARD_T, -K.BOARD_T + SK_O), "팔 축 고리": ring(O, Z_RING, 4.0),
         "손잡이 축 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_O), "손잡이 축 고리": ring(P, Z_RING, 4.0), "덮개": cover(),
         "받침대": stud_local().translate((STUD_W[0], STUD_W[1], 0.0)), "받침대 꼬치": sk(STUD_W, ZF[1] - SK_PIN, ZF[1])}
    for h in H_POST:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_POST)
    return d


def movers(s):
    """s = (th, ps, phi). phi 가 None 이면 물린 팔(th 를 따름)"""
    th, ps, phi = s
    phi = arm_engaged(th) if phi is None else phi
    T, a = rod_pose(th, ps)
    p = pin_at(phi)
    turn = lambda m, ang, c: m.rotate((0.0, 0.0, ang)).translate((c[0], c[1], 0.0))      # noqa: E731
    return {"팔": turn(arm_local(), phi, O), "팔 핀": sk(p, *ZPIN), "바늘": turn(needle_local(), phi, O),
            "편심 막대": turn(rod_solid(), a, T), "크랭크": turn(crank_local(), th, C), "크랭크 핀": sk(polar(C, E, th), *ZCP),
            "손잡이 원판": turn(disc_local(), th, C), "레버": turn(lever_local(), -ps, P), "고리 손잡이": turn(handle_local(), -ps, P)}


ASM = (90.0, 0.0, None)                                  # 조립 자세: 막대가 가운데, 물림


# ═════════════════ 핀과 갭 ═════════════════
def pin_in_rod(th, ps, phi):
    """팔 핀 가운데를 막대 좌표로"""
    T, a = rod_pose(th, ps)
    p = pin_at(phi)
    return rot2((p[0] - T[0], p[1] - T[1]), -a)


def pin_gap(th, ps, phi, e=0.0):
    g = rod_plan().buffer(e, 16) if e else rod_plan()
    q = Point(pin_in_rod(th, ps, phi))
    return (-g.boundary.distance(q) if g.contains(q) else g.distance(q)) - (PR + e)


def pushed(th, ps, phi):
    """막대에 닿은 팔은 가장 가까운 빈자리로 밀려남(0.05도 걸음, 양쪽)"""
    if pin_gap(th, ps, phi) >= 0.0:
        return phi
    for d in np.arange(0.05, 16.0, 0.05):
        for q in (phi + d, phi - d):
            if abs(q) <= ARM_LIM + 0.01 and pin_gap(th, ps, q) >= 0.0:
                return float(q)
    return phi


def lower_walk(th, phi0, n=140):
    """손잡이를 놓아 막대를 내리는 동안 팔이 phi0 에 걸려 있다가 벌어진 입에 밀려가는 길: [(ps, phi)], 지나간 가장 작은 틈"""
    phi, out, low = phi0, [], 99.0
    for ps in np.linspace(T_END, 0.0, n):
        ps = float(ps)
        phi = pushed(th, ps, phi)
        out.append((ps, float(phi)))
        low = min(low, pin_gap(th, ps, phi))
    return out, low


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """덮개 밖에서 손가락이 만나는 것. 덮개 안의 팔, 핀, 막대, 레버 뒤쪽, 크랭크 원판, 받침 꼬치는 좁은 창 검사로 대신함"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    holes = [circ(HUB_R + 0.2, C), circ(HUB_R + 0.2, O), circ(HUB_P + 0.2, P), circ(K.SKEWER_D / 2 + 0.2, STUD_W)] + [circ(K.SKEWER_D / 2 + 0.2, c) for c in post_c()]
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "덮개": ("fix", fat(plate_plan().union(unary_union(holes))), Z1),
            "받침대": ("fix", fat(circ(STUD_R, STUD_W)), ZF[1]),
            "돌림 원판": ("c", fat(circ(R_DISC, C, 192)), ZF[1]),
            "돌림 손잡이": ("c", fat(circ(KN_R, (C[0] + R_KN, C[1]))), ZKN),
            "바늘과 축 고리": ("n", fat(affinity.translate(unary_union([needle_plan(), circ(K.RING_OD / 2)]), *O)), Z_RING + 4.0),
            "고리 손잡이와 축 고리": ("h", fat(affinity.translate(unary_union([handle_plan(), circ(K.RING_OD / 2)]), *P)), Z_RING + 4.0)}


def about(c, a):
    co, si = math.cos(a * DEG), math.sin(a * DEG)
    return (a, (c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1]))


def poses2d(th_c, phi, ps):
    return {"c": about(C, th_c), "n": about(O, phi), "h": about(P, -ps)}


def path_engaged(t, e):
    return poses2d(t, arm_engaged(t), 0.0)


def path_free(t, e):
    return poses2d(t, 0.0, T_END)


@lru_cache(None)
def lift_phi(th, ps):
    """당기는 길에서의 팔: 제 무게로 곧게 늘어지려 하고, 갭의 벽과 입이 붙든 만큼만 물림 쪽에 남음"""
    if pin_gap(th, ps, 0.0) >= 0.0:
        return 0.0
    want = arm_engaged(th)
    lo, hi = 0.0, 1.0
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if pin_gap(th, ps, m * want) >= 0.0 else (m, hi)
    return hi * want


def path_lift(t, e, s):
    return poses2d(s, lift_phi(s, t), t)


def path_needle(t, e):
    return poses2d(90.0, t, T_END)


def pinch_paths():
    kn = (C[0] + R_KN, C[1])
    tip = (O[0], O[1] - NEEDLE - 5.0)
    hand = (P[0] + HAND[0], P[1] + HAND[1])
    return [X.Path("물린 채 돌림 손잡이 한 바퀴", path_engaged, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 원판과 바늘뿐"),
            X.Path("분리한 채 돌림 손잡이 한 바퀴", path_free, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 원판뿐"),
            X.Path("고리 손잡이를 당기고 되돌리기", path_lift, 0.0, T_END, "swing", hand=[("h", hand)], same="손잡이는 꼬치 둘레로 돌기만 함", hold=(0.0, 360.0, 5, "크랭크 각")),
            X.Path("바늘을 손으로 흔들기(분리)", path_needle, -ARM_LIM, ARM_LIM, "swing", hand=[("n", tip)], same="바늘은 제 축에서 돌기만 함")]


def finger_solids(path, t, e):
    if path.startswith("물린"):
        s = (t % 360.0, 0.0, None)
    elif path.startswith("분리"):
        s = (t % 360.0, T_END, 0.0)
    elif path.startswith("바늘"):
        s = (90.0, T_END, t)
    else:
        a = float(path.split("크랭크 각 ")[1].rstrip(")"))
        s = (a, t, lift_phi(a, t))
    return [*statics().values(), *movers(s).values()]


@lru_cache(None)
def nip():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    why = "덮개의 통 속에서 도는 틈 0.2 mm 는 윤곽 오차 0.3 안"
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"n": ends, "h": ends}, no_play={"c": why}, rules=True, confirm=X.no_finger(finger_solids))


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


# ═════════════════ 힘과 응력 ═════════════════
F_PIN = X.HOLD * (NEEDLE + 5.0) / LA                     # 바늘 끝을 50 으로 붙들고 돌릴 때 두 핀이 받는 힘
R_HAND = math.hypot(*HAND)
T_HAND = X.HOLD * R_HAND                                 # 고리 손잡이 끝을 50 으로 밀 때의 비틀림
F_STOP = T_HAND / STOP_D                                 # 그때 멈춤 날개가 턱을 미는 힘


def z_round(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def stress_rows():
    H = X.HOLD
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    root, band = 13.5, 7.5
    d_cross = math.dist((0, 0), (-12.0, 27.0))
    return [
        (f"팔 핀 꼬치(바늘을 붙들고 돌릴 때 {F_PIN:.0f} 뉴턴)", F_PIN * ((ZR[0] + ZR[1]) / 2 - ZA[1]) / zsk, X.LIM_SK),
        ("크랭크 핀 꼬치(같은 힘)", F_PIN * (ZC0 - (ZR[0] + ZR[1]) / 2) / zsk, X.LIM_SK),
        ("돌림 손잡이 기둥 뿌리(층 사이)", H * (ZKN - ZF[1]) / z_round(2 * KN_R), X.LIM_X),
        ("크랭크 육각 돌기 뿌리(층 사이)", H * (ZKN - ZF[0]) / z_round(HEX), X.LIM_X),
        ("고리 손잡이 육각 돌기의 비틀림(층 사이 어긋남, 한계는 층 사이의 0.58배)", T_HAND / (2 * z_round(HEX_P, K.TURN_D)), 0.58 * X.LIM_X),
        ("고리 손잡이 뿌리(눕힌 판 굽힘)", H * (R_HAND - 11.0) / ((ZF[1] - ZF[0]) * root ** 2 / 6), X.LIM_P),
        ("고리 손잡이 엇지르는 데 위(두 가닥이 나눔, 눕힌 판 굽힘)", H * (R_HAND - d_cross) / (2 * (ZF[1] - ZF[0]) * band ** 2 / 6), X.LIM_P),
        ("레버 멈춤 날개(눕힌 판 굽힘)", F_STOP * (STOP_D - HUB_P) / ((ZLUG - ZA[0]) * LUG_W ** 2 / 6), X.LIM_P),
        ("덮개의 턱(층 사이, 날개가 누름)", F_STOP * (Z0 - (ZSTOP + ZLUG) / 2) / z_round(2 * STOP_R), X.LIM_X),
        ("팔 통의 육각 돌기 뿌리(층 사이, 바늘을 밀 때)", H * (ZF[1] - ZF[0]) / z_round(HEX, K.TURN_D), X.LIM_X),
        ("바늘(옆으로 밀 때 눕힌 판 굽힘)", H * (NEEDLE - 10.0) / ((ZF[1] - ZF[0]) * NEEDLE_W ** 2 / 6), X.LIM_P),
        ("팔 축과 손잡이 축 꼬치(뒤판과 덮개가 두 곳에서 받침, 앞 끝을 밀 때)", H * (ZF[1] - Z1) / zsk, X.LIM_SK),
        ("받침대 꼬치 토막(받침대 앞 끝을 밀 때)", H * (ZF[1] - Z1) / zsk, X.LIM_SK),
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
    dict(file="188-cover.stl", label="덮개(창, 턱, 벽, 크랭크 통 한 몸)", count=1, make=lambda: flat_make(flip(cover())), pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 20퍼센트"),
    dict(file="188-arm.stl", label="팔", count=1, make=lambda: flat_make(arm_local()), pose="납작한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="188-rod.stl", label="편심 막대", count=1, make=lambda: flat_make(rod_solid()), pose="눕혀 뽑아요. 벽 4겹, 채움 50퍼센트, 눈에 띄는 색"),
    dict(file="188-lever.stl", label="레버 뒤쪽(짧은 팔)", count=1, make=lambda: flat_make(lever_local()), pose="납작한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="188-handle.stl", label="고리 손잡이(레버의 긴 팔)", count=1, make=lambda: flat_make(handle_local()), pose="눕혀 뽑아요. 벽 6겹, 채움 100퍼센트, 눈에 띄는 색"),
    dict(file="188-crank.stl", label="크랭크", count=1, make=lambda: flat_make(flip(crank_local())), pose="육각 돌기를 바닥에 놓고 원판이 위로 가게 뽑아요(서포트 없이). 벽 6겹, 채움 100퍼센트"),
    dict(file="188-disc.stl", label="돌림 손잡이 원판", count=1, make=lambda: flat_make(disc_local()), pose="납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="188-needle.stl", label="바늘(팔이 어디를 향하는지 보임)", count=1, make=lambda: flat_make(needle_local()), pose="눕혀 뽑아요. 채움 100퍼센트, 빨간색"),
    dict(file="188-stud.stl", label="손잡이 받침대", count=1, make=lambda: flat_make(stud_local()), pose="눕혀 뽑아요. 채움 100퍼센트"),
]
SKEWERS = [
    dict(len=SK_POST, count=10, use="덮개를 뒤판에", at=list(H_POST)),
    dict(len=SK_O, count=2, use="팔의 흔들 축과 손잡이의 축", at=[H_O, H_PIV]),
    dict(len=SK_REST, count=1, use="막대 왼쪽 받침", at=[H_REST]),
    dict(len=SK_PIN, count=3, use="팔 핀, 크랭크 핀, 받침대 꽂이(부품 구멍에 눌러 끼움)", at=[]),
]
RINGS = {4: 3, 2: 1}
BUY = []


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="돌림 손잡이를 돌리면 편심 핀이 막대를 좌우로 밀고 당겨요. 막대 끝의 아래로 열린 홈이 팔의 핀을 물고 있어서 팔도 함께 흔들려요. "
              "길게 휜 고리 손잡이를 오른쪽으로 당기면 반대쪽 짧은 팔이 막대를 아래에서 밀어 올려 핀이 홈에서 빠져요. 그러면 막대만 오가고 팔은 멈춰요.",
    steps=[
        f"꼬치를 {SK_POST} mm 10개, {SK_O} mm 2개, {SK_REST} mm 1개, {SK_PIN} mm 3개로 잘라 끝을 사포로 다듬고, 4 mm 고리 3개와 2 mm 고리 1개를 뽑아 둬요.",
        f"{SK_REST} mm 꼬치 1개를 {H_REST} 구멍에 끝까지 꽂고, 4 mm 고리와 2 mm 고리를 차례로 끼워요.",
        f"{SK_PIN} mm 꼬치 1개를 팔 아래 구멍에 뒤 끝이 맞게 눌러 끼워 팔 핀을 만들어요. {SK_O} mm 꼬치 1개를 {H_O} 구멍에 끝까지 꽂고 팔을 통이 앞으로 오게 걸어요.",
        "편심 막대의 오른쪽 홈을 팔 핀 위에 얹고, 왼쪽은 받침 꼬치 위에 올려요.",
        f"{SK_O} mm 꼬치 1개를 {H_PIV} 구멍에 끝까지 꽂고, 레버 뒤쪽을 짧은 팔이 왼쪽 위(막대 아래)로 가게 걸어요.",
        f"책상에서 덮개 뒤에 크랭크(통이 왼쪽 큰 구멍으로)를 넣고 앞에서 돌림 손잡이 원판을 눌러 끼워요. {SK_PIN} mm 꼬치 1개는 크랭크 뒤 구멍에, 또 1개는 덮개 앞의 작은 구멍에 눌러 끼우고 받침대를 앞 끝에 맞춰 끼워요.",
        f"덮개를 뒤판에 대면서 크랭크 핀을 막대의 세로 홈에 넣어요. {SK_POST} mm 꼬치 10개를 {', '.join(H_POST)} 구멍에 끝까지 꽂아요.",
        "팔 통의 육각 돌기에는 바늘을 아래로, 레버의 육각 돌기에는 고리 손잡이를 끝이 받침대에 놓이게 끼우고, 4 mm 고리를 하나씩 눌러 끼워요.",
        "돌림 손잡이를 돌려 바늘이 흔들리는지 봐요. 고리 손잡이를 오른쪽으로 끝까지 당기고 놓은 뒤 다시 돌리면 막대만 움직여요. 손잡이를 왼쪽으로 되돌려 받침대에 놓으면 다시 물려요.",
    ],
    ask=["고리 손잡이를 당기면 짧은 팔은 어느 쪽으로 움직일까요? 막대는 왜 올라갈까요?",
         "손잡이를 당겨 둔 채 돌림 손잡이를 계속 돌리면 무엇이 움직이고 무엇이 멈춰 있을까요?",
         "손을 놓아도 막대가 들려 있는 것은 무엇 때문일까요?"],
    simplify=[
        "원본의 레버는 막대 위의 받침에 걸려 짧은 팔이 핀을 위에서 눌러요. 여기서는 레버를 뒤판 꼬치에 달고 짧은 팔이 막대를 아래에서 들어요. 손가락이 끼지 않게 하려고 바꿨어요.",
        "원본의 노치 a 는 무엇에 걸리는지 판화로 알 수 없어 작은 이로 표시만 해요. 여기서는 짧은 팔이 가장 높은 데를 조금 지나 멈추어, 막대와 손잡이의 무게로 그대로 있어요.",
        "원본의 편심 원판과 띠쇠 대신, 크랭크 핀이 막대의 세로 홈을 밀어요.",
        "원본에는 막대를 앞에서 가리는 덮개가 없어요. 여기서는 손가락이 끼지 않게 좁은 창 덮개를 씌웠어요.",
        "팔은 덮개 속에 있고, 앞의 빨간 바늘이 팔과 똑같이 움직여요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 손잡이와 원판을 앞으로 세게 잡아당기면 빠질 수 있어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def pin(s):
        p = pin_at(arm_engaged(s[0]) if s[2] is None else s[2])
        return [np.array((p[0] + a, p[1] + b, ZPIN[1] + 0.05)) for a in (-1.5, 0.0, 1.5) for b in (-1.5, 0.0, 1.5)]

    def on_rod(pts):
        def f(s):
            T, a = rod_pose(s[0], s[1])
            return [np.array((*(np.array(rot2(q, a)) + T), ZR[1] + 0.05)) for q in pts]
        return f

    def lp(s):
        c = lpin(s[1])
        return [np.array((c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG), ZR[1] + 0.05)) for r in (1.0, 3.0) for a in range(0, 360, 45)]

    def hd(s):
        line = catmull(LOOP, 4)
        return [np.array((*(np.array(rot2(q, -s[1])) + P), ZF[1] + 0.05)) for q in line[4:]]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.8, 6.4), (0.0, 1.75, 0.0), (0.0, 115.0, 10.0), 50.0)
    poses = [(float(t), ps, None if ps == 0.0 else 0.0) for ps in (0.0, T_END) for t in (0.0, 90.0, 180.0, 270.0)]
    return X.seen({"고리 손잡이": hd, "팔 핀": pin, "갭 둘레": on_rod([(a, b) for a in (-8.0, -5.0, 5.0, 8.0) for b in (-1.0, 1.0, 3.0, 5.0)]),
                   "받침 핀": lp, "편심 막대": on_rod([(x, b) for x in np.arange(US, ROD_END, 5.0) for b in (-4.0, 0.0, 4.0, 6.5)])}, solids, poses, eye)


def centroid_angle():
    """고리 손잡이와 레버 뒤쪽을 합친 무게중심(같은 채움으로 봄)의 축에서 본 각과 거리(물림 자세)"""
    V, S_ = 0.0, np.zeros(2)
    for m in (handle_local(), lever_local()):
        tm = K.to_mesh(m)
        V += tm.volume
        S_ += tm.volume * tm.center_mass[:2]
    c = S_ / V
    return math.degrees(math.atan2(c[1], c[0])) % 360, float(np.hypot(*c)), V / 1000


def check():
    rows, T_ = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_O, H_REST, H_PIV, *H_POST]
    rows.add("자리: 꼬치가 뒤판 구멍에, 덮개가 뒤판 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in holes)
             and COV[0] >= K.BOARD_X[0] and COV[2] <= K.BOARD_X[1] and COV[1] >= K.BASE_TOP and COV[3] <= K.BOARD_Y[1], f"팔 축 {H_O}, 손잡이 축 {H_PIV}, 막대 받침 {H_REST}, 덮개 꼬치 {', '.join(H_POST)}")
    ths = [float(v) for v in np.linspace(0.0, 360.0, 73)]
    # 요점
    held = [pin_gap(t, 0.0, arm_engaged(t)) for t in ths]
    catch = min(min(pin_gap(t, 0.0, math.degrees(math.asin((E * math.cos(t * DEG) + s * 1.2) / LA)), e) for s in (-1, 1)) for t in ths[::6] for e in (0.0, -0.3))
    swing = max(arm_engaged(t) for t in ths) - min(arm_engaged(t) for t in ths)
    rows.add("요점 1: 물렸을 때 핀이 갭 속에 있어 막대를 따라 팔이 흔들림", min(held) >= 0.0 and catch < 0.0 and swing > 10.0,
             f"한 바퀴 핀과 갭 틈 {min(held):.2f} 이상, 핀이 1.2 mm 어긋나면 갭 벽에 닿음. 막대 행정 {2 * E:g} mm, 팔 흔들림 {swing:.1f}도")
    stuck = arm_engaged(0.0)
    free = min(pin_gap(t, T_END, p) for t in ths for p in (-stuck, 0.0, stuck))
    freew = min(pin_gap(t, T_END, p) for t in ths for p in (-ARM_LIM, ARM_LIM))
    rises = [rod_pose(t, T_END)[0][1] - YR for t in ths]
    rows.add("요점 2: 손잡이를 당기면 핀이 갭에서 빠져 막대만 오가고 팔은 멈춤", free > 0.5,
             f"손잡이를 {T_END:g}도 돌리면 막대가 {rod_alpha(T_END):.1f}도 들려 갭이 {min(rises):.1f}에서 {max(rises):.1f} mm 올라감. 팔이 물린 범위 어디에 있든 핀 틈 {free:.2f} mm 이상"
             f"(바늘을 손으로 턱 끝까지 밀면 {freew:.2f} mm)")
    order = [rod_alpha(float(v)) for v in np.linspace(0, T_END, 141)]
    idle = LPIN_R * 0 + REST[1] + PR - (lpin(0.0)[1] + LPIN_R)
    rows.add("물렸을 때 받침 핀은 막대에서 떨어지고, 당기면 짧은 팔이 막대를 밀어 올림", idle >= 1.0 and order[0] == 0.0 and order[-1] > 5.0,
             f"물림에서 틈 {idle:.2f} mm, 당긴 각 {next(float(v) for v, a in zip(np.linspace(0, T_END, 141), order) if a > 0):.0f}도부터 막대가 들림")
    # 멈춤(노치 a 대신): 꼭대기를 지나 턱에 닿음
    peak = max(order)
    drop = (peak - order[-1]) * DEG * (O[0] - REST[0])
    com_a, com_r, vol_h = centroid_angle()
    rows.add("당긴 채 놓아도 그대로: 받침 핀이 꼭대기를 지나 멈추고(되돌리려면 막대를 더 들어야 함), 손잡이 무게도 턱 쪽으로 눌러 처지지 않음",
             drop >= 1.0 and com_a > 90.0 + 5.0 and com_a - T_END < 90.0 - 5.0,
             f"막대는 가장 높을 때보다 갭에서 {drop:.1f} mm 낮은 데서 멈춤. 손잡이와 레버의 무게중심은 축에서 {com_r:.1f} mm, 물림에서 {com_a:.0f}도(왼쪽 위), 당기면 {com_a - T_END:.0f}도(오른쪽 위)")
    # 다시 물림: 팔이 턱 안 어느 자리에 걸려 있어도
    worst, err, low = 0.0, 0.0, 99.0
    for t in ths[::3]:
        for p0 in (-ARM_LIM, -stuck, 0.0, stuck, ARM_LIM):
            path, l = lower_walk(t, p0)
            low = min(low, l)
            err = max(err, abs(pin_in_rod(t, 0.0, path[-1][1])[0]))
    rows.add("다시 물림: 팔이 턱 안 어느 자리에 걸려 있어도, 어느 크랭크 자리에서 손잡이를 되돌려도 벌린 입이 핀을 갭에 들임", low >= -0.05 and err <= GAB - PR,
             f"팔 시작 자리 빼기 {ARM_LIM:g}도에서 {ARM_LIM:g}도, 크랭크 {len(ths[::3])}자리. 다 내렸을 때 핀과 갭 가운데의 어긋남 {err:.2f} mm 이하(갭의 옆 틈 {GAB - PR:.2f}), 내리는 길의 가장 작은 틈 {low:.2f} mm")
    # 세로 홈
    vs = []
    for t in ths:
        for ps in np.linspace(0, T_END, 36):
            Tp, a = rod_pose(t, float(ps))
            cp = polar(C, E, t)
            vs.append(rot2((cp[0] - Tp[0], cp[1] - Tp[1]), -a)[1])
    rows.add("크랭크 핀이 세로 홈 안에서만 움직임(막대가 기운 때 포함)", min(vs) - PR >= -23.2 and max(vs) + PR <= 18.5, f"홈 속 핀 가운데 {min(vs):.1f}에서 {max(vs):.1f}(홈은 빼기 23.2에서 18.5)")
    # 막대의 무게
    com = rod_plan().centroid.coords[0]
    marg = []
    for t in ths:
        for ps in np.linspace(0, T_END, 15):
            Tp, a = rod_pose(t, float(ps))
            x = rot2(com, a)[0] + Tp[0]
            right = lpin(float(ps))[0] - LPIN_R * math.sin(a * DEG) if a > 0 else O[0] - E
            marg.append(min(x - REST[0], right - x))
    rows.add("막대가 제 무게로 안 기울어짐: 무게중심이 늘 받침 꼬치와 오른쪽 받침(팔 핀 또는 받침 핀) 사이", min(marg) >= 1.0, f"가장 가까운 여유 {min(marg):.1f} mm(당기는 길과 크랭크 한 바퀴)")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2) + ["window_probe()"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(덮개 밖: 뒤판, 바닥판, 덮개, 받침대, 돌림 원판과 손잡이, 바늘, 고리 손잡이. 덮개 안은 창 검사)")
    deep, npt = J["window_probe()"]
    inner = max(ZR[1], ZPIN[1], ZC1, ZLUG)
    wmax = max(g.buffer(-SLOT_W / 2 - 0.05).area for g in windows())
    ring_gap = max(HUB_P + 0.2 - HUB_P, HUB_R + 0.2 - HUB_R)
    rows.add("덮개 안으로 손가락이 못 듦: 창에 밀어 넣어도 움직이는 것에 못 닿고, 덮개에는 손잡이를 위한 홈이 없음", deep > inner + 3.0 and wmax < 1e-6 and ring_gap < 0.3,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 가는 손가락 끝이 창 {npt}자리에서 가장 깊이 z {deep:.1f}(막대, 핀, 멈춤 날개의 맨 앞 z {inner:g}). 손잡이와 바늘은 둥근 구멍 속 통으로만 지나가며 틈 {ring_gap:.1f} mm")
    rows.stress(stress_rows(), note=f"바늘 끝을 한 손 50 뉴턴으로 붙들고 돌리는 힘, 고리 손잡이를 축에서 {R_HAND:.0f} mm 에서 50 뉴턴으로 미는 힘")
    foot = box(*COV)
    top = lambda c, r, z: [(c[0] + r * a, c[1] + r * b, z) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]     # noqa: E731
    pull = X.anchor_pull(foot, post_c(), {"돌림 손잡이": top(C, R_KN, ZKN), "고리 손잡이": [(*(np.array(rot2(HAND, -a)) + P), ZF[1]) for a in (0.0, T_END)],
                                          "바늘": [(O[0], O[1] - NEEDLE, ZF[1])]})
    rows.pegs(pull, len(H_POST))
    poses = [(t, 0.0, None) for t in ths[::2]] + [(t, T_END, p) for t in ths[::2] for p in (-stuck, 0.0, stuck)]
    poses += [(t, float(ps), lift_phi(t, float(ps))) for t in (0.0, 90.0, 180.0, 270.0) for ps in np.linspace(0, T_END, 29)]
    poses += [(t, ps, phi) for t in (0.0, 45.0, 90.0, 135.0, 180.0, 270.0) for p0 in (-ARM_LIM, ARM_LIM) for ps, phi in lower_walk(t, p0)[0][::6]]
    v, who, n = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(물려 돌릴 때, 분리해 돌릴 때, 당기고 되돌릴 때)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    z = (0, 0, 1)
    sub = m["크랭크"] + m["크랭크 핀"] + m["손잡이 원판"] + S0["덮개"] + S0["받침대"] + S0["받침대 꼬치"]
    todo = [("받침 꼬치", S0["받침 꼬치"], z, 30.0), ("고리 4", S0["받침 고리 4"], z, 20.0), ("고리 2", S0["받침 고리 2"], z, 20.0), ("팔 축 꼬치", S0["팔 축 꼬치"], z, 50.0),
            ("팔", m["팔"] + m["팔 핀"], z, 45.0), ("편심 막대", m["편심 막대"], z, 45.0), ("손잡이 축 꼬치", S0["손잡이 축 꼬치"], z, 50.0), ("레버", m["레버"], z, 45.0),
            ("덮개 묶음", sub, z, 45.0), *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 35.0) for h in H_POST),
            ("바늘", m["바늘"], z, 20.0), ("고리 손잡이", m["고리 손잡이"], z, 20.0), ("팔 축 고리", S0["팔 축 고리"], z, 20.0), ("손잡이 축 고리", S0["손잡이 축 고리"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"팔 앞(고리)": X.first_stop(m["팔"] + m["바늘"], [S0["팔 축 고리"]], z), "레버 앞(고리)": X.first_stop(m["레버"] + m["고리 손잡이"], [S0["손잡이 축 고리"]], z),
          "막대 앞(갈비)": X.first_stop(m["편심 막대"], [S0["덮개"]], z), "막대 뒤(고리)": X.first_stop(m["편심 막대"], [S0["받침 고리 2"], m["팔"]], (0, 0, -1)),
          "크랭크 앞(통)": X.first_stop(m["크랭크"], [S0["덮개"]], z), "크랭크 뒤(원판)": X.first_stop(m["손잡이 원판"], [S0["덮개"]], (0, 0, -1))}
    rows.add("안 빠짐: 고리, 덮개의 갈비와 통, 손잡이 원판이 막음", all(t < 2.5 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치, 고리, 받침대는 마찰로 버팀")
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "손잡이 원판, 고리 손잡이, 바늘, 받침대를 앞으로 50 뉴턴으로 잡아당기면 눌러 끼운 육각 돌기와 고리가 빠질 수 있음(부러지거나 끼는 일은 아님). 막대와 받침 핀의 마찰은 셈하지 않음")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 합이 300 세제곱 cm 아래", sum(vol.values()) < 300, f"합 {sum(vol.values()):.0f}: " + ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    rows.add("꼬치 길이 5 mm 단위, 고리 속까지 닿음", all(q["len"] % 5 == 0 for q in SKEWERS) and -K.BOARD_T + SK_O >= Z_RING + 3.0 and -K.BOARD_T + SK_REST >= ZR[1] and -K.BOARD_T + SK_POST <= Z1 and ZF[1] - SK_PIN < Z1,
             f"덮개 {SK_POST} mm(끝 {-K.BOARD_T + SK_POST}), 두 축 {SK_O} mm(끝 {-K.BOARD_T + SK_O}, 고리 {Z_RING}에서), 받침 {SK_REST} mm(끝 {-K.BOARD_T + SK_REST}), 핀 {SK_PIN} mm 3개(받침대 꽂이 뒤 끝 {ZF[1] - SK_PIN:g})")
    used = sum(q["count"] for q in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"], *T_, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T_ for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == 16 and 5 <= len(T_) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 개수와 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {named ^ set(holes)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"cover": ("#dbeafe", "#1e3a8a"), "rod": ("#f59e0b", "#92400e"), "arm": ("#94a3b8", "#334155"), "lever": ("#4f86c6", "#1e3a5f"),
       "disc": ("#cbd5e1", "#475569"), "needle": ("#dc4a3a", "#7f1d1d"), "handle": ("#16a34a", "#14532d"), "ring": ("#dbe3ec", "#64748b"), "crank": ("#e8c25a", "#8a6a1a")}


def front(s):
    th, ps, phi = s
    phi = arm_engaged(th) if phi is None else phi
    atO = lambda g: affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *O)          # noqa: E731
    atP = lambda g: affinity.translate(affinity.rotate(g, -ps, origin=(0, 0)), *P)          # noqa: E731
    return {"arm": atO(arm_plan()), "pin": circ(PR, pin_at(phi)), "rod": to_world(rod_plan(), th, ps),
            "lever": atP(lever_plan()), "lpin": circ(LPIN_R, lpin(ps)), "handle": atP(handle_plan()), "needle": atO(needle_plan()),
            "disc": affinity.translate(circ(R_DISC).difference(hexa()), *C), "knob": circ(KN_R, polar(C, R_KN, th)),
            "cover": plate_plan(), "crank": circ(CR_R, C), "cpin": circ(PR, polar(C, E, th)), "stud": circ(STUD_R, STUD_W).difference(circ(PR, STUD_W))}


def ring_2d(h):
    return circ(K.RING_OD / 2, K.hole(h)).difference(circ(K.SKEWER_D / 2, K.hole(h)))


def draw_assembly():
    f = K.Fig(1900, 820)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(덮개를 비치게 그림)", "h", "start", px=True)
    f.text(20, 52, "왼쪽: 막대가 핀을 물고 팔을 흔듦. 오른쪽: 고리 손잡이를 당겨 짧은 팔이 막대를 들면 팔은 멈춤", "s", "start", px=True)
    for cx, s, cap in ((520, (90.0, 0.0, None), "물림"), (1390, (45.0, T_END, 0.0), "분리(손잡이를 당김)")):
        f.at(cx, 780, 3.2)
        f.board()
        f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        g = front(s)
        f.path(g["arm"], *COL["arm"], 1.0)
        f.path(g["lever"], *COL["lever"], 1.0)
        f.path(g["rod"], *COL["rod"], 1.0)
        f.path(g["lpin"], *COL["lever"], 1.0)
        f.path(g["pin"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["crank"], *COL["crank"], 1.0)
        f.path(g["cpin"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["cover"], *COL["cover"], 1.0, 0.28)
        f.path(g["disc"], *COL["disc"], 1.0, 0.45)
        f.path(g["knob"], *COL["disc"], 1.0)
        f.path(g["stud"], *COL["disc"], 1.0)
        f.path(g["needle"], *COL["needle"], 1.0)
        f.path(g["handle"], *COL["handle"], 1.0, 0.85)
        for h in (*H_POST, H_O, H_PIV):
            f.skewer_end(*K.hole(h), name="")
        f.path(ring_2d(H_O), *COL["ring"], 1.0)
        f.path(ring_2d(H_PIV), *COL["ring"], 1.0)
        for h in H_POST:
            f.text(K.hole(h)[0], K.hole(h)[1] + (-9.0 if h.endswith("5") else 6.5), h, "hn")
        f.text(O[0] + 12, O[1] - 3, H_O, "hn")
        f.text(P[0] + 10, P[1] - 5, H_PIV, "hn")
        f.text(REST[0], REST[1] - 8, H_REST, "hn")
        f.text(0, 196, cap, "t")
    f.at(520, 780, 3.2)
    f.label(C[0] - 10, C[1] - 12, -112, 52, "돌림 손잡이", "end", "s")
    f.label(40, YR + 4, 103, 104, "편심 막대(갭)", "start", "s")
    f.label(O[0] + 2, O[1] - 22, 103, 140, "바늘(팔과 함께)", "start", "s")
    f.label(P[0] - 20, P[1] + 46, -44, 184, "고리 손잡이", "end", "s")
    f.label(P[0] + NOTCH[0], P[1] + NOTCH[1], 20, 184, "노치 a(표시)", "start", "s")
    f.label(STUD_W[0], STUD_W[1] - 3, -60, 40, "손잡이 받침대", "end", "s")
    f.label(lpin(0.0)[0], lpin(0.0)[1] - 2, 20, 48, "짧은 팔(막대를 듦)", "start", "s")
    f.arc_arrow(C[0], C[1], 26.0, 40.0, 140.0)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1250)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.6
    at = dict(cover=(320, 360), rod=(900, 220), arm=(1350, 260), lever=(1500, 520), handle=(700, 580), crank=(900, 590), disc=(1070, 600), needle=(1230, 590), stud=(1360, 590))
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
    K.notes(f, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_POST} mm 10개, {SK_O} mm 2개, {SK_REST} mm 1개, {SK_PIN} mm 3개.", "멈춤 고리 4 mm 3개, 2 mm 1개(공통 파일). 사서 더할 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T_ = GUIDE["steps"]
    g = front(ASM)
    rest = [ring_2d(H_REST)]
    arm = [g["arm"].difference(g["pin"])]
    rod = [g["rod"]]
    lev = [g["lever"].union(g["lpin"])]
    sub = [g["cover"], g["disc"], g["knob"], g["stud"]]
    need = [g["needle"], g["handle"], ring_2d(H_O), ring_2d(H_PIV)]
    old2 = [*rest, *arm]
    old3 = [*old2, *rod]
    old4 = [*old3, *lev]
    sks = [H_REST, H_O, H_PIV]
    steps = [
        dict(cap=T_[0], old=[]),
        dict(cap=T_[1], new=rest, sk=[H_REST]),
        dict(cap=T_[2], old=rest, new=arm, sk=[H_O], sk_old=[H_REST]),
        dict(cap=T_[3], old=old2, new=rod, sk_old=[H_REST, H_O]),
        dict(cap=T_[4], old=old3, new=lev, sk=[H_PIV], sk_old=[H_REST, H_O]),
        dict(cap=T_[5], new=sub, old=[]),
        dict(cap=T_[6], old=old4, new=[g["cover"]], sk=list(H_POST), sk_old=sks),
        dict(cap=T_[7], old=[*old4, *sub], new=need, sk_old=[*sks, *H_POST]),
        dict(cap=T_[8], old=[*sub, *need], sk_old=[H_O, H_PIV, *H_POST], spin=[(C[0], C[1], 26.0, 40.0, 140.0)], arrows=[(P[0] - 14, P[1] + 60, P[0] + 16, P[1] + 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T_, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n_, at, solid: dict(kind="skewer", len=n_, at=at, solid=solid)       # noqa: E731
    rg = lambda t_, solid: dict(kind="ring", t=t_, solid=solid)                       # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T_[0], add=[]),
        dict(text=T_[1], add=[sk_(SK_REST, H_REST, S_["받침 꼬치"]), rg(4, S_["받침 고리 4"]), rg(2, S_["받침 고리 2"])]),
        dict(text=T_[2], add=[sk_(SK_O, H_O, S_["팔 축 꼬치"]), pr("arm", m["팔"]), sk_(SK_PIN, "팔 핀", m["팔 핀"])]),
        dict(text=T_[3], add=[pr("rod", m["편심 막대"])]),
        dict(text=T_[4], add=[sk_(SK_O, H_PIV, S_["손잡이 축 꼬치"]), pr("lever", m["레버"])]),
        dict(text=T_[5], add=[pr("crank", m["크랭크"]), pr("cover", S_["덮개"]), pr("disc", m["손잡이 원판"]), pr("stud", S_["받침대"]),
                              sk_(SK_PIN, "크랭크 핀", m["크랭크 핀"]), sk_(SK_PIN, "받침대 꽂이", S_["받침대 꼬치"])]),
        dict(text=T_[6], add=[sk_(SK_POST, h, S_[f"덮개 꼬치 {h}"]) for h in H_POST]),
        dict(text=T_[7], add=[pr("needle", m["바늘"]), pr("handle", m["고리 손잡이"]), rg(4, S_["팔 축 고리"]), rg(4, S_["손잡이 축 고리"])]),
        dict(text=T_[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
