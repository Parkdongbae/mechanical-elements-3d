# 189 분리 장치 변형 3 — 출력만으로 만들기(구멍판, 세운 뒤판 정면)
# 돌림 손잡이(편심 4 mm 의 핀)가 긴 편심 막대의 왼쪽 끝(두 가닥 끝)을 돌리고, 막대 허브 아래의 갭(아래로 열린 홈)이 위 흔들 축에 매달린 굽은 팔의 핀을 물어 팔을 흔들어요.
# 막대 오른쪽 끝은 짧은 링크로 위의 「당김 막대」에 매달려 있어요. 당김 막대 손잡이를 잡아 올려 오른쪽으로 밀고 살짝 내려놓으면 막대 옆의 갈고리가 덮개 속 선반(노치)에 얹혀
# 막대 오른쪽 끝이 들린 채 머물고, 갭이 핀 위로 빠져 막대만 헛오가요. 186 은 아래에서 받쳐 들고, 189 는 위에서 끌어올려 매달아요.
# 손가락이 드는 홈을 덮개 앞판에 내지 않아요: 혀가 지나는 홈은 당김 막대에 있고, 덮개 안에서 뻗은 혀 두 개가 그 홈을 지나요. 덮개 윗벽의 틈은 뒤 막이가 메우고 옆 틈은 그린 값 5.8 mm(한쪽 0.3 크게 뚫려도 6.1 mm).
# 노치 a 는 덮개 속 선반이에요. 막대를 올려 오른쪽으로 밀고 내려놓으면 막대 옆의 갈고리 이가 선반에 얹히고, 선반 끝의 돋움이 되돌아가지 못하게 해요.
# 덮개(폭 6 창) 안의 팔·막대·링크·크랭크 원판은 손가락이 못 닿아 끼임 몸에서 빼고 창 검사로 대신해요(n186·n198·n284 의 꼴).
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. th: 크랭크 각, sl: 당김 막대가 ㄱ자 길을 따라간 길이(0 = 연결).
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

NO = 189
NAME = "분리 장치 변형 3"
MODEL = "m189"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O = "M8"                                               # 팔의 흔들 축
H_STOP = ["L6", "N6"]                                    # 팔 멈춤 꼬치(덮개 속)
H_BL, H_BU = "O10", "O13"                                # 당김 막대 뒤 받침(아래), 뒤 막이(위)
H_POST = ["C1", "G1", "Q1", "C8", "Q8", "C15", "G15", "K15", "M15", "Q13"]          # 덮개를 붙드는 꼬치
O = K.hole(H_O)                                          # (20, 90)
LA = 40.0                                                # 팔 길이
PIN0 = O[1] - LA                                         # 곧게 늘어진 팔 핀 높이 50
SEAT = 0.35                                              # 핀 가운데가 갭 자리 가운데보다 위
YR = PIN0 - SEAT                                         # 편심 막대 가운데 높이(연결)
C = (-60.0, YR)                                          # 크랭크 축(덮개의 통이 받침)
E = 4.0                                                  # 편심
LG, LRR = 80.0, 100.0                                    # 막대: 편심 핀 눈에서 갭까지, 링크 눈까지
LINK = 30.0
PR = K.SKEWER_D / 2                                      # 꼬치 반지름
GAB, MOUTH = PR + 0.75, 13.5                             # 갭 반폭, 아래 벌린 입 반폭
SLOPE = 34.0                                             # 입 비탈(수평에서)
MOUTH_Y = -2.0 - (MOUTH - GAB) * math.tan(SLOPE * DEG)   # 입 아래 끝 높이(막대 기준)
BX = 40.0                                                # 당김 막대 가운데 x(= 링크 윗 눈)
FREE = 3.2                                               # 링크 아래 눈의 긴 구멍: 연결 때 핀이 여기서 놀아 당김 막대는 안 움직임
D0 = YR + LINK - FREE / 2                                # 링크 윗 눈 높이(연결: 당김 막대가 혀에 얹혀 가만히 있음)

UP, SHIFT, DROP = 20.5, 5.5, 3.0                         # ㄱ자 길: 올림, 오른쪽, 내려앉음
J0 = LineString([(0.0, 0.0), (0.0, UP), (SHIFT, UP), (SHIFT, UP - DROP)])
SL_END = J0.length
TW, TH = 4.0, 11.0                                       # 덮개 혀의 폭, 높이
TX = 43.0                                                # 혀 가운데 x
TY = (109.0, 143.5)                                      # 아래, 위 혀 높이
PLAY_T = (0.2, 0.3)                                      # 아래, 위 혀의 옆 틈(위를 헐겁게: 옆으로 밀면 덮개 윗벽이 먼저 받음)
NECK_CL = 0.25                                          # 덮개 윗벽 틈과 당김 막대 목 사이(한쪽)
# 노치: 덮개 속 턱(선반)과 막대 오른쪽의 갈고리 이. 옆으로 밀면 선반 위로 가고, 선반 왼쪽 끝의 돋움(입술)이 되돌아가지 못하게 막음
LEDGE_Y = 158.0                                          # 선반 윗면
TOOTH_W, TOOTH_H, NIB_W, NIB_H = 5.6, 7.5, 2.7, 1.8      # 이가 막대 옆으로 나온 길이, 높이, 아래 발의 폭과 높이
LIP_W, LIP_H = 2.3, 1.5
LEDGE_T = 6.0
ZLD = 16.5                                               # 선반 뒤 끝

# ═════════════════ 앞뒤 ═════════════════
ZA = (0.8, 5.8)                                          # 팔
ZR = (7.0, 12.0)                                         # 막대
ZL = (12.2, 15.8)                                        # 링크
ZB = (16.2, 24.2)                                        # 당김 막대
ZBK = (0.1, 16.0)                                        # 뒤 받침, 뒤 막이
ZPIN = (1.0, 11.0)                                       # 팔 핀(10 mm)
ZCP = (2.0, 17.0)                                        # 크랭크 핀(15 mm)
ZRP = (5.0, 20.0)                                        # 링크 아래 핀(15 mm)
ZDP = (7.0, 22.0)                                        # 링크 위 핀(15 mm)
RG_C, RG_R, RG_D = 2.8, 16.0, 7.8                        # 고리 뒤 끝: 크랭크 핀, 링크 아래, 링크 위
ZC0, ZC1, ZCH, ZCT = 13.0, 16.0, 19.4, 28.9              # 크랭크 원판 뒤, 원뿔 시작, 통 시작, 통 끝
ZBOSS = 19.6                                             # 덮개 크랭크 통의 뒤 끝
Z0, Z1 = 28.0, 31.0                                      # 덮개 앞판
ZTB = 24.4                                               # 혀 밑동(당김 막대 앞을 붙듦)
ZTT = 16.5                                               # 혀 끝
ZSLOT = 24.4                                             # 덮개 윗벽 틈의 앞 끝
ZF = (31.3, 36.3)                                        # 손잡이 원판, 바늘
ZSTUB = 36.3
ZKN = 46.3                                               # 돌림 손잡이 기둥 앞 끝
Z_RING = 36.5
SK_O, SK_POST, SK_PIN, SK_LP, SK_BK, SK_STOP = 50, 35, 10, 15, 20, 10
HUB_R, CR_R, HEX = 8.0, 11.0, 12.0
R_KN, KN_R = 17.0, 5.0
NEEDLE = 24.0
EYE_R = 12.0                                             # 팔 눈 고리(원본의 큰 고리)

COV = (-85.0, 8.5, 68.0, 172.0)                          # 덮개 겉 (x0, y0, x1, y1)
WALL_T = 2.4
BAR_W = 18.0
HEAD_B = K.BOARD_Y[1] + 17.0                                   # 손잡이 머리 아래(연결)
HEAD_T, HEAD_W = HEAD_B + 10.0, 34.0
NECK_SLOT = (BX - BAR_W / 2 - NECK_CL, BX + BAR_W / 2 + SHIFT + NECK_CL)       # 덮개 윗벽 틈
WIN_Y = (38.0, 99.0)                                     # 세로 창의 아래, 위(가로로 긴 막대가 창 살에 통째로 가리지 않게 세로로 냄)
WIN_X = (-76.0, 62.0)
SLOT_W, PITCH_W = 6.0, 8.1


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
    """ㄱ자 길에서 당김 막대의 옮김 (dx, dy)"""
    q = J0.interpolate(min(max(sl, 0.0), SL_END))
    return (q.x, q.y)


def ecc(th):
    return (C[0] + E * math.cos(th * DEG), C[1] + E * math.sin(th * DEG))


def pin_at(phi):
    return (O[0] + LA * math.sin(phi * DEG), O[1] - LA * math.cos(phi * DEG))


@lru_cache(None)
def arm_engaged(th):
    """갭이 핀을 문 때의 팔 각(도): 편심 핀 눈에서 갭까지 80 인 자리"""
    e = ecc(th)
    lo, hi = -20.0, 20.0
    for _ in range(40):
        m = (lo + hi) / 2
        p = pin_at(m)
        lo, hi = (m, hi) if math.hypot(p[0] - e[0], p[1] - SEAT - e[1]) < LG else (lo, m)
    return lo


def rod_on_pin(th):
    """갭이 핀에 얹혔을 때 막대 각(라디안)"""
    e, p = ecc(th), pin_at(arm_engaged(th))
    return math.atan2(p[1] - SEAT - e[1], p[0] - e[0])


def eye_at(th, a):
    e = ecc(th)
    return (e[0] + LRR * math.cos(a), e[1] + LRR * math.sin(a))


def rod_hung(th, d):
    """링크에 매달린 막대 각: 링크 윗 눈 d 에서 LINK 아래"""
    lo, hi = -0.35, 0.7
    for _ in range(40):
        m = (lo + hi) / 2
        r = eye_at(th, m)
        lo, hi = (m, hi) if math.hypot(r[0] - d[0], r[1] - d[1]) > LINK and r[1] < d[1] else (lo, m)
    return lo


@lru_cache(None)
def pose(th, sl):
    """(막대 각, 당김 막대 옮김 (dx, dy), 막대가 링크에 매달렸는가)"""
    dx, dy = jpos(sl)
    a_on = rod_on_pin(th)
    if sl > 0.0:
        a = rod_hung(th, (BX + dx, D0 + dy))
        if a > a_on:
            return (a, (dx, dy), True)
    return (a_on, (dx, dy), False)


# ═════════════════ 평면 윤곽 ═════════════════
def gab_cut():
    """갭(자리 가운데가 원점): 위는 반원, 곧은 벽 2 mm, 아래는 벌린 입"""
    seat = unary_union([circ(GAB, n=96), box(-GAB, -2.0, GAB, 0.0)])
    mouth = Polygon([(-GAB, -2.0), (GAB, -2.0), (MOUTH, MOUTH_Y), (MOUTH, -30.0), (-MOUTH, -30.0), (-MOUTH, MOUTH_Y)])
    return unary_union([seat, mouth])


@lru_cache(None)
def rod_plan():
    """편심 막대(편심 핀 눈이 원점, +x 가 갭 쪽): 두 가닥 왼쪽 끝, 가운데 몸, 위로 불룩한 허브와 아래 갭, 오른쪽 링크 눈"""
    g = unary_union([box(0.0, -6.0, LRR, 6.0), circ(8.0), box(-16.0, -6.5, 0.0, 6.5),
                     Polygon([(LG - 22, 5.0), (LG - 10, 12.0), (LG + 10, 12.0), (LG + 18, 5.0), (LG + 17, MOUTH_Y), (LG - 17, MOUTH_Y), (LG - 16, -5.0)]),
                     circ(7.0, (LRR, 0.0))]).buffer(1.0, 16).buffer(-1.0, 16)
    fork = LineString([(-20.0, 0.0), (-10.5, 0.0)]).buffer(1.7, 16)                       # 두 가닥으로 갈라진 끝
    slit = LineString([(20.0, 0.0), (44.0, 0.0)]).buffer(1.6, 16)                          # 원본 막대 몸의 긴 홈
    return g.difference(unary_union([fork, slit, affinity.translate(gab_cut(), LG, 0.0), circ(K.TURN_D / 2, n=64), circ(K.FIT_D / 2, (LRR, 0.0), 64)]))


def link_plan():
    """링크(윗 눈이 (0, LINK), 아래 긴 구멍의 아래 끝이 원점)"""
    g = LineString([(0, 0), (0, LINK)]).buffer(5.0, 24)
    return g.difference(unary_union([LineString([(0.0, 0.0), (0.0, FREE)]).buffer(K.TURN_D / 2, 32), circ(K.TURN_D / 2, (0.0, LINK), 64)]))


def tongue_rect(x, y):
    return box(x - TW / 2, y - TH / 2, x + TW / 2, y + TH / 2)


def bar_slot(i):
    """당김 막대의 혀가 지나는 홈(막대 좌표): 아래는 좁은 세로 다리, 맨 위(올림 끝 DROP 안)만 옆으로 넓은 방"""
    y = TY[i]
    leg = unary_union([tongue_rect(TX, y), tongue_rect(TX, y - UP)]).convex_hull
    room = unary_union([tongue_rect(TX - dx, y - dy) for dx in (0.0, SHIFT) for dy in (UP - DROP, UP)]).convex_hull
    return unary_union([leg, room]).buffer(PLAY_T[i], join_style=2)


TOOTH_Y = LEDGE_Y - (UP - DROP)                          # 연결 때 이의 발 아래 높이
XR = BX + BAR_W / 2                                      # 막대 오른쪽 모서리


def tooth_plan():
    return unary_union([box(XR - 1.0, TOOTH_Y + NIB_H, XR + TOOTH_W, TOOTH_Y + TOOTH_H), box(XR + TOOTH_W - NIB_W, TOOTH_Y, XR + TOOTH_W, TOOTH_Y + NIB_H + 0.01)])


def ledge_plan():
    """덮개 속 선반과 왼쪽 끝의 입술(오른쪽은 덮개 옆벽에 붙음)"""
    x0, x1 = XR + SHIFT + 0.3, COV[2] - WALL_T + 0.01           # 막대 몸이 오른쪽 끝에 가도 선반에 안 닿음
    return unary_union([box(x0, LEDGE_Y - LEDGE_T, x1, LEDGE_Y), box(x0, LEDGE_Y - 0.01, x0 + LIP_W, LEDGE_Y + LIP_H)])


@lru_cache(None)
def bar_plan():
    """당김 막대(연결 자리의 세상 좌표): 아래 링크 눈, 긴 몸, 위 손잡이 머리"""
    body = unary_union([circ(5.5, (BX, D0)), box(BX - BAR_W / 2, D0 + 1.0, BX + BAR_W / 2, HEAD_B + 2.0), box(BX - 5.5, D0, BX + 5.5, D0 + 4.0),
                        box(BX - HEAD_W / 2, HEAD_B, BX + HEAD_W / 2, HEAD_T)]).buffer(1.0, 16).buffer(-1.0, 16)
    return unary_union([body, tooth_plan()]).difference(unary_union([bar_slot(0), bar_slot(1), circ(K.FIT_D / 2, (BX, D0), 64)]))


def arm_plan():
    """팔(흔들 축이 원점, 곧게 늘어진 자세): 큰 눈 고리, 잘록한 목, 오른쪽으로 굽은 아래 팔, 핀 자리"""
    neck = Polygon([(-7.0, -6.0), (7.0, -6.0), (6.2, -13.0), (4.8, -18.0), (4.8, -23.0), (-4.8, -23.0), (-4.8, -18.0), (-6.2, -13.0)])
    curve = LineString([(0, -22.0), (1.5, -28.0), (3.0, -33.0), (2.0, -37.0), (0, -LA)]).buffer(4.8, 24)
    return unary_union([circ(EYE_R), neck, curve, circ(7.0, (0, -LA))]).difference(unary_union([circ(K.TURN_D / 2, n=64), circ(K.FIT_D / 2, (0, -LA), 64)]))


def arm_widths():
    """핀에서 d 만큼 위의 팔 단면 폭 [(d, 폭)]"""
    g = arm_plan()
    out = []
    for y in np.arange(-LA + 8.0, -EYE_R + 0.01, 0.5):
        out.append((y + LA, g.intersection(LineString([(-40, y), (40, y)])).length))
    return out


@lru_cache(None)
def stop_angles():
    """팔이 멈춤 꼬치에 닿는 각(왼쪽, 오른쪽)"""
    g = arm_plan().union(circ(7.0, (0, -LA)))
    stops = unary_union([circ(PR, (K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]), 64) for h in H_STOP])
    out = []
    for s in (-1.0, 1.0):
        lo, hi = 0.0, 20.0
        for _ in range(30):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if affinity.rotate(g, s * m, origin=(0, 0)).intersects(stops) else (m, hi)
        out.append(s * lo)
    return tuple(out)


def windows():
    keep = unary_union([circ(13.0, C, 96), circ(11.0, O, 96)] + [circ(6.0, c) for c in post_c()])
    out = []
    for x in np.arange(WIN_X[0] + SLOT_W / 2, WIN_X[1] - SLOT_W / 2 + 0.01, PITCH_W):
        s = LineString([(float(x), WIN_Y[0] + SLOT_W / 2), (float(x), WIN_Y[1] - SLOT_W / 2)]).buffer(SLOT_W / 2, 16).difference(keep)
        out += [g for g in getattr(s, "geoms", [s]) if g.area > 30.0]
    return out


def cover_outer():
    return box(*COV).buffer(-3.0, 16).buffer(3.0, 16)


def post_c():
    return [K.hole(h) for h in H_POST]


@lru_cache(None)
def plate_plan():
    cut = [*windows(), circ(HUB_R + 0.2, C, 128), circ(HUB_R + 0.2, O, 128)]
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
    m -= K.prism(box(NECK_SLOT[0], COV[3] - WALL_T - 1.0, NECK_SLOT[1], COV[3] + 1.0), 0.0, ZSLOT)      # 당김 막대가 나오는 틈(뒤가 트임)
    for y in TY:
        m += K.prism(box(TX - 8.0, y - 7.0, TX + 8.0, y + 7.0), ZTB, Z0 + 0.01)
        m += K.prism(tongue_rect(TX, y), ZTT, ZTB + 0.01)
    m += K.prism(ledge_plan(), ZLD, Z0 + 0.01)              # 노치 선반
    for c in post_c():                                    # 벽이 꼬치 구멍을 조금 메우므로 마지막에 다시 뚫음
        m -= cyl(K.FIT_D / 2, 0.0, Z1 + 1.0, c, 64)
    return m


@lru_cache(None)
def block_solid(i):
    """당김 막대 뒤를 받치는 두 토막(아래 받침, 위 막이). 위 막이는 덮개 윗벽 틈의 뒤를 메움"""
    if i == 0:
        g, c = box(33.0, 105.0, 48.0, 118.0), K.hole(H_BL)
    else:
        g, c = box(NECK_SLOT[0] + 0.25, 128.0, NECK_SLOT[1] - 0.25, COV[3]), K.hole(H_BU)
    return K.prism(g, *ZBK) - cyl(K.FIT_D / 2, -1.0, ZBK[1] + 1.0, c, 64)


@lru_cache(None)
def arm_local():
    """팔(흔들 축이 원점): 납작한 팔 + 앞으로 통과 육각 돌기"""
    m = K.prism(arm_plan(), *ZA)
    m += cyl(HUB_R, ZA[1] - 0.01, ZF[0]) - cyl(K.TURN_D / 2, 0.0, ZF[0] + 1.0, n=64)
    m += K.prism(hexa().difference(circ(K.TURN_D / 2, n=64)), ZF[0] - 0.01, ZSTUB)
    return m


@lru_cache(None)
def crank_local():
    """크랭크(축이 원점, th = 0 이면 핀이 오른쪽): 뒤 원판, 비탈, 통, 육각 돌기"""
    m = cone(CR_R, CR_R, ZC0, ZC1 + 0.01) + cone(CR_R, HUB_R, ZC1, ZCH) + cone(HUB_R, HUB_R, ZCH - 0.01, ZCT)
    m += cone(HUB_R, HEX / 2, ZCT, ZF[0]) + K.prism(hexa(), ZF[0] - 0.01, ZSTUB)
    return m - cyl(K.FIT_D / 2, ZC0 - 1.0, ZC0 + 4.0, (E, 0.0), 64)


def disc_plan():
    """돌림 손잡이 팔(축이 원점): 편심 막대가 덜 가려지게 원판 대신 좁은 팔"""
    return unary_union([circ(10.0), LineString([(0, 0), (R_KN, 0)]).buffer(6.5, 32), circ(7.0, (R_KN, 0.0))])


@lru_cache(None)
def disc_local():
    """돌림 손잡이 팔과 손잡이 기둥(축이 원점)"""
    m = K.prism(disc_plan().difference(hexa(extra=0.15)), *ZF)
    return m + cyl(KN_R, ZF[1] - 0.01, ZKN, (R_KN, 0.0))


def needle_plan():
    """바늘: 팔과 같은 굽은 모양 + 큰 눈 고리 모양의 머리"""
    curve = LineString([(0, -8.0), (0, -12.0), (2.5, -16.0), (3.0, -18.5), (1.6, -21.0), (0, -NEEDLE)]).buffer(4.0, 24)
    return unary_union([circ(EYE_R), curve]).difference(hexa(extra=0.15))


@lru_cache(None)
def needle_local():
    m = K.prism(needle_plan(), *ZF)
    return m - cyl(1.7, ZF[1] - 0.8, ZF[1] + 1.0, (0.0, -NEEDLE), 48)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), *ZR)


@lru_cache(None)
def link_local():
    return K.prism(link_plan(), *ZL)


@lru_cache(None)
def bar_solid():
    return K.prism(bar_plan(), *ZB)


# ═════════════════ 서 있는 것, 움직이는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "팔 축 꼬치": sk(O, -K.BOARD_T, -K.BOARD_T + SK_O), "팔 축 고리": ring(O, Z_RING, 4.0),
         "뒤 받침": block_solid(0), "뒤 막이": block_solid(1),
         "받침 꼬치": sk(K.hole(H_BL), -K.BOARD_T, -K.BOARD_T + SK_BK), "막이 꼬치": sk(K.hole(H_BU), -K.BOARD_T, -K.BOARD_T + SK_BK), "덮개": cover()}
    for h in H_STOP:
        d[f"멈춤 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_STOP)
    for h in H_POST:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_POST)
    return d


def link_pose(r, d):
    """링크의 (돌린 각, 원점 자리): 윗 눈은 d 에, 긴 구멍은 아래 핀 r 을 지나는 줄에"""
    u = math.hypot(d[0] - r[0], d[1] - r[1])
    ux, uy = (d[0] - r[0]) / u, (d[1] - r[1]) / u
    return math.degrees(math.atan2(-ux, uy)), (d[0] - LINK * ux, d[1] - LINK * uy)


def movers(s):
    """s = (th, sl, phi). phi 가 None 이면 물린 팔(th 를 따름)"""
    th, sl, phi = s
    phi = arm_engaged(th) if phi is None else phi
    a, (dx, dy), _ = pose(th, sl)
    e = ecc(th)
    r = eye_at(th, a)
    d = (BX + dx, D0 + dy)
    lean, foot = link_pose(r, d)
    p = pin_at(phi)
    return {"팔": arm_local().rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0)), "팔 핀": sk(p, *ZPIN),
            "바늘": needle_local().rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0)),
            "편심 막대": rod_local().rotate((0.0, 0.0, math.degrees(a))).translate((e[0], e[1], 0.0)),
            "크랭크": crank_local().rotate((0.0, 0.0, th)).translate((C[0], C[1], 0.0)), "크랭크 핀": sk(e, *ZCP), "크랭크 고리": ring(e, RG_C, 4.0),
            "손잡이 원판": disc_local().rotate((0.0, 0.0, th)).translate((C[0], C[1], 0.0)),
            "링크": link_local().rotate((0.0, 0.0, lean)).translate((foot[0], foot[1], 0.0)),
            "아래 핀": sk(r, *ZRP), "아래 고리": ring(r, RG_R, 4.0), "위 핀": sk(d, *ZDP), "위 고리": ring(d, RG_D, 4.0),
            "당김 막대": bar_solid().translate((dx, dy, 0.0))}


ASM = (90.0, 0.0, None)                                  # 조립 자세: 막대가 수평에 가깝게, 물림


# ═════════════════ 핀과 갭 ═════════════════
def pin_local(th, sl, phi):
    a = pose(th, sl)[0]
    e, p = ecc(th), pin_at(phi)
    x, y = p[0] - e[0], p[1] - e[1]
    return (math.cos(a) * x + math.sin(a) * y, -math.sin(a) * x + math.cos(a) * y)


def pin_gap_full(th, sl, phi):
    g = rod_plan()
    q = Point(pin_local(th, sl, phi))
    return (-g.boundary.distance(q) if g.contains(q) else g.distance(q)) - PR


def pushed(th, sl, phi):
    """팔이 phi 에 있는데 막대를 내려 겹치면, 갭의 벌린 입이 팔을 물림 자리 쪽으로 밀어 냄"""
    if pin_gap_full(th, sl, phi) > 0.0:
        return phi
    want = arm_engaged(th)
    lo, hi = 0.0, 1.0
    for _ in range(14):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if pin_gap_full(th, sl, phi + m * (want - phi)) > 0.0 else (m, hi)
    return phi + hi * (want - phi)


def lower_run(th, phi0, n=61):
    """노치에서 아래까지 내리는 길: [(sl, 팔 각, 핀 틈)]"""
    phi, out = phi0, []
    for sl in np.linspace(SL_END, 0.0, n):
        sl = float(sl)
        phi = pushed(th, sl, phi)
        out.append((sl, phi, pin_gap_full(th, sl, phi)))
    return out


# ═════════════════ 끼임 ═════════════════
def notch():
    return box(NECK_SLOT[0], COV[3] - WALL_T, NECK_SLOT[1], COV[3] + 5.0)


def top_bar():
    """덮개 밖으로 나오는 당김 막대(목과 손잡이). 덮개 속으로 이어지는 아래쪽은 덮개 앞판 윤곽에 가려진 채 넣음"""
    return bar_plan().intersection(box(0.0, 128.0, 100.0, 300.0))


def pinch_bodies(e):
    """덮개 밖에서 손가락이 만나는 것. 덮개 안의 팔, 핀, 막대, 링크, 크랭크 원판, 멈춤 꼬치는 좁은 창 검사로 대신함. 덮개 윗벽의 틈은 윗벽 두께만큼 윤곽에서 따냄"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    shell = plate_plan().union(unary_union([circ(HUB_R + 0.2, C), circ(HUB_R + 0.2, O)] + [circ(K.SKEWER_D / 2 + 0.2, c) for c in post_c()])).difference(notch())
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "덮개": ("fix", fat(shell), Z1),
            "돌림 팔": ("c", fat(affinity.translate(disc_plan(), *C)), ZF[1]),
            "돌림 손잡이": ("c", fat(circ(KN_R, (C[0] + R_KN, C[1]))), ZKN),
            "바늘과 축 고리": ("n", fat(affinity.translate(unary_union([needle_plan(), circ(K.RING_OD / 2)]), *O)), Z_RING + 4.0),
            "당김 손잡이": ("s", fat(top_bar()), ZB[1])}


def poses2d(th_c, phi, move):
    """무리마다 (돌린 각, 원점 자리). 윤곽을 세상 좌표로 준 몸은 축 둘레로 돌린 것을 옮겨 줌"""
    def about(c, a):
        co, si = math.cos(a * DEG), math.sin(a * DEG)
        return (a, (c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1]))
    return {"c": about(C, th_c), "n": about(O, phi), "s": (0.0, move)}


def path_engaged(t, e):
    return poses2d(t, arm_engaged(t % 360.0), pose(t % 360.0, 0.0)[1])


def path_free(t, e):
    return poses2d(t, 0.0, pose(t % 360.0, SL_END)[1])


def path_lift(t, e, s):
    return poses2d(s, arm_engaged(s) if jpos(t)[1] < 6.0 else 0.0, pose(s, t)[1])


def path_needle(t, e):
    return poses2d(90.0, t, pose(90.0, SL_END)[1])


def pinch_paths():
    kn = (C[0] + R_KN, C[1])
    tip = (O[0], O[1] - NEEDLE - 5.0)
    grip = (BX, (HEAD_B + HEAD_T) / 2)
    return [X.Path("물린 채 돌림 손잡이 한 바퀴", path_engaged, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 손잡이 팔과 바늘뿐(당김 손잡이는 혀에 얹혀 가만히 있음)"),
            X.Path("분리한 채 돌림 손잡이 한 바퀴", path_free, 0.0, 360.0, "loop", hand=[("c", kn)], same="덮개 밖은 제 축에서 도는 손잡이 팔뿐"),
            X.Path("당김 손잡이를 올려 걸고 내리기", path_lift, 0.0, SL_END, "swing", hand=[("s", grip)], same="혀와 홈을 따라가는 길이라 윤곽 오차에 안 바뀜", hold=(0.0, 360.0, 5, "크랭크 각")),
            X.Path("바늘을 손으로 흔들기(분리)", path_needle, stop_angles()[0], stop_angles()[1], "swing", hand=[("n", tip)], same="바늘은 제 축에서 돌기만 함")]


def finger_solids(path, t, e):
    if path.startswith("물린"):
        s = (t % 360.0, 0.0, None)
    elif path.startswith("분리"):
        s = (t % 360.0, SL_END, 0.0)
    elif path.startswith("바늘"):
        s = (90.0, SL_END, t)
    else:
        a = float(path.split("크랭크 각 ")[1].rstrip(")"))
        s = (a, t, None if jpos(t)[1] < 6.0 else 0.0)
    return [*statics().values(), *movers(s).values()]


@lru_cache(None)
def nip():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    why = "덮개의 통 속에서 도는 틈 0.2 mm 는 윤곽 오차 0.3 안"
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"n": ends, "s": ends}, no_play={"c": why}, rules=True, confirm=X.no_finger(finger_solids))


BALL_R = 7.5 / 2 - 0.3


def push_ball(plate, x, y, floor):
    """손가락 끝 공을 앞에서 (x, y) 로 밀어 넣어 가장 깊이 가는 z"""
    ball = mf.Manifold.sphere(BALL_R, 24)
    z = Z1 + BALL_R + 0.1
    while z > floor and X.hit(ball.translate((x, y, z - 0.2)), plate) < 1e-3:
        z -= 0.2
    return z - BALL_R


def window_probe():
    """창마다 손가락 끝(가는 손가락이 눌린 지름 7.5 에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄"""
    plate = K.prism(cover_outer().difference(unary_union(windows()).buffer(0.3, 16)), Z0, Z1)
    deep, n = 99.0, 0
    for g in windows():
        x0, y0, x1, y1 = g.bounds
        for y in np.arange(y0 + min(3.0, (y1 - y0) / 2), y1 - min(3.0, (y1 - y0) / 2) + 0.1, 4.0):
            n += 1
            deep = min(deep, push_ball(plate, (x0 + x1) / 2, float(y), 8.0))
    return float(deep), n


def top_probe():
    """덮개 윗벽 틈(틈이 한쪽 0.3 크게 뚫린 것으로 봄): 당김 막대가 왼쪽 끝, 오른쪽 끝에 있을 때 남는 옆 틈에 같은 공을 위에서 밀어 넣어 윗벽 아래로 지나는가. (가장 깊이 간 y, 옆 틈)"""
    y0, y1 = COV[3] - WALL_T, COV[3]
    ball = mf.Manifold.sphere(BALL_R, 24)
    low, gaps = 999.0, []
    for dx in (0.0, SHIFT):
        parts = [box(COV[0], y0, NECK_SLOT[0] - 0.3, y1), box(NECK_SLOT[1] + 0.3, y0, COV[2], y1), box(BX - BAR_W / 2 + dx, y0 - 20.0, BX + BAR_W / 2 + dx, y1 + 10.0)]
        solid = sum((K.prism(p, 0.0, Z1) for p in parts), mf.Manifold())
        for a, b in ((NECK_SLOT[0] - 0.3, BX - BAR_W / 2 + dx), (BX + BAR_W / 2 + dx, NECK_SLOT[1] + 0.3)):
            gaps.append(b - a)
            for x in np.linspace(a, b, 5):
                y = y1 + BALL_R + 0.1
                while y > y0 - 12.0 and X.hit(ball.translate((float(x), y - 0.2, 19.0)), solid) < 1e-3:
                    y -= 0.2
                low = min(low, y - BALL_R)
    return float(low), float(max(gaps))


# ═════════════════ 힘과 응력 ═════════════════
F_PIN = X.HOLD * (NEEDLE + 5.0) / LA                     # 바늘 끝을 50 으로 붙들고 돌릴 때 두 핀이 받는 힘


def z_round(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def stress_rows():
    H = X.HOLD
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    t_a = ZA[1] - ZA[0]
    arm = max(F_PIN * d / (t_a * w ** 2 / 6) for d, w in arm_widths())
    top = HEAD_T + UP                                     # 가장 높이 올린 손잡이 앞 끝
    neck_fb = H * (top - COV[3]) / (BAR_W * (ZB[1] - ZB[0]) ** 2 / 6)
    neck_lr = H * (top - COV[3]) / ((ZB[1] - ZB[0]) * BAR_W ** 2 / 6)
    wall_y, lip_y = COV[3] - WALL_T / 2, LEDGE_Y + LIP_H / 2
    z_tx = TH * TW ** 2 / 6                               # 혀 옆 굽힘
    lever = ZTB - (ZB[0] + ZB[1]) / 2
    f_wall = H * (top - wall_y) / (wall_y - TY[0])        # 옆으로 밀 때: 덮개 윗벽과 아래 혀가 받음
    f_low = H * (top - lip_y) / (lip_y - TY[0])           # 걸린 채 왼쪽으로 밀 때: 선반 입술과 아래 혀가 받음
    f_lip = H * (top - TY[0]) / (lip_y - TY[0])
    z_lip = ZB[1] - ZLD
    nib_x = XR + TOOTH_W - NIB_W / 2 + SHIFT
    tongue = max(f_wall, f_low) * lever / z_tx
    return [
        (f"팔 핀 꼬치(바늘을 붙들고 돌릴 때 {F_PIN:.0f} 뉴턴)", F_PIN * ((ZR[0] + ZR[1]) / 2 - ZA[1]) / zsk, X.LIM_SK),
        ("크랭크 핀 꼬치(같은 힘)", F_PIN * (ZC0 - (ZR[0] + ZR[1]) / 2) / zsk, X.LIM_SK),
        ("돌림 손잡이 기둥 뿌리(층 사이)", H * (ZKN - ZF[1]) / z_round(2 * KN_R), X.LIM_X),
        ("크랭크 육각 돌기 뿌리(층 사이)", H * (ZKN - ZF[0]) / z_round(HEX), X.LIM_X),
        ("팔 통의 육각 돌기 뿌리(층 사이, 바늘을 밀 때)", H * (ZF[1] - ZF[0]) / z_round(HEX, K.TURN_D), X.LIM_X),
        ("바늘(옆으로 밀 때 눕힌 판 굽힘)", H * (NEEDLE - EYE_R) / ((ZF[1] - ZF[0]) * 8.0 ** 2 / 6), X.LIM_P),
        ("팔(바늘을 붙든 힘이 핀에 걸림, 눕힌 판 굽힘, 단면마다 가장 큰 것)", arm, X.LIM_P),
        ("당김 막대 목(가장 올린 손잡이 끝을 앞뒤로)", neck_fb, X.LIM_P),
        ("당김 막대 목(옆으로)", neck_lr, X.LIM_P),
        ("덮개 혀 뿌리(손잡이를 옆으로, 층 사이)", tongue, X.LIM_X),
        ("덮개 혀 뿌리(연결 때 손잡이를 아래로 누름, 두 혀가 나눔, 층 사이)", H / 2 * lever / (TW * TH ** 2 / 6), X.LIM_X),
        (f"노치 입술 굽힘(걸린 채 왼쪽으로 밀 때 {f_lip:.0f} 뉴턴)", f_lip * LIP_H / 2 / (z_lip * LIP_W ** 2 / 6), X.LIM_P),
        ("노치 입술 밀림(같은 힘)", f_lip / (z_lip * LIP_W), X.LIM_P),
        ("노치 이의 발 굽힘(같은 힘)", f_lip * (NIB_H - LIP_H / 2) / ((ZB[1] - ZB[0]) * NIB_W ** 2 / 6), X.LIM_P),
        ("노치 이의 목 굽힘과 눌림(같은 힘)", f_lip * ((TOOTH_H - NIB_H) / 2 + NIB_H - LIP_H / 2) / ((ZB[1] - ZB[0]) * (TOOTH_H - NIB_H) ** 2 / 6) + f_lip / ((ZB[1] - ZB[0]) * (TOOTH_H - NIB_H)), X.LIM_P),
        ("노치 선반(걸린 채 손잡이를 아래로 누름, 옆벽에서 내민 만큼 굽힘)", H * (COV[2] - WALL_T - nib_x) / ((Z0 - ZLD) * LEDGE_T ** 2 / 6), X.LIM_P),
        ("링크 아래 핀 꼬치(손잡이를 누를 때)", H * ((ZL[0] + ZL[1]) / 2 - ZR[1]) / zsk, X.LIM_SK),
        ("링크 위 핀 꼬치(손잡이를 당길 때)", H * (ZB[0] - (ZL[0] + ZL[1]) / 2) / zsk, X.LIM_SK),
        ("팔 멈춤 꼬치(바늘을 50 으로 밀어 팔이 걸릴 때)", H * (NEEDLE + 5.0) / 20.0 * ((ZA[0] + ZA[1]) / 2) / zsk, X.LIM_SK),
        ("팔 축 꼬치(뒤판과 덮개가 두 곳에서 받침, 바늘 앞을 밀 때)", H * (ZF[1] - Z1) / zsk, X.LIM_SK),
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
    dict(file="189-cover.stl", label="덮개(세로 창, 혀 두 개, 벽, 크랭크 통 한 몸)", count=1, make=lambda: flat_make(flip(cover())), pose="앞면을 바닥에 놓고 벽과 혀가 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 25퍼센트"),
    dict(file="189-arm.stl", label="굽은 팔", count=1, make=lambda: flat_make(arm_local()), pose="납작한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="189-rod.stl", label="편심 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀 뽑아요. 벽 4겹, 채움 50퍼센트, 눈에 띄는 색"),
    dict(file="189-link.stl", label="링크", count=1, make=lambda: flat_make(link_local()), pose="눕혀 뽑아요. 채움 100퍼센트"),
    dict(file="189-bar.stl", label="당김 막대(손잡이 한 몸)", count=1, make=lambda: flat_make(bar_solid()), pose="눕혀 뽑아요. 벽 6겹, 채움 100퍼센트, 눈에 띄는 색"),
    dict(file="189-crank.stl", label="크랭크", count=1, make=lambda: flat_make(flip(crank_local())), pose="육각 돌기를 바닥에 놓고 원판이 위로 가게 뽑아요(서포트 없이). 벽 6겹, 채움 100퍼센트"),
    dict(file="189-disc.stl", label="돌림 손잡이 팔", count=1, make=lambda: flat_make(disc_local()), pose="납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 벽 6겹, 채움 100퍼센트"),
    dict(file="189-needle.stl", label="바늘(팔과 같은 굽은 모양)", count=1, make=lambda: flat_make(needle_local()), pose="눕혀 뽑아요. 채움 100퍼센트, 빨간색"),
    dict(file="189-back-low.stl", label="뒤 받침", count=1, make=lambda: flat_make(block_solid(0)), pose="구멍이 위아래로 가게 눕혀 뽑아요. 채움 50퍼센트"),
    dict(file="189-back-top.stl", label="뒤 막이", count=1, make=lambda: flat_make(block_solid(1)), pose="구멍이 위아래로 가게 눕혀 뽑아요. 채움 30퍼센트"),
]
SKEWERS = [
    dict(len=SK_POST, count=len(H_POST), use="덮개를 뒤판에", at=list(H_POST)),
    dict(len=SK_O, count=1, use="팔의 흔들 축", at=[H_O]),
    dict(len=SK_BK, count=2, use="뒤 받침과 뒤 막이", at=[H_BL, H_BU]),
    dict(len=SK_STOP, count=2, use="팔이 멀리 못 가게 막는 멈춤", at=list(H_STOP)),
    dict(len=SK_PIN, count=1, use="팔 핀(팔 구멍에 눌러 끼움)", at=[]),
    dict(len=SK_LP, count=3, use="크랭크 핀과 링크의 두 핀(부품 구멍에 눌러 끼움)", at=[]),
]
RINGS = {4: 4}
BUY = []


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="돌림 손잡이를 돌리면 편심 핀이 긴 막대를 앞뒤로 밀고 당겨요. 막대 허브 아래의 열린 홈이 팔의 핀을 물고 있어서 위에 매달린 굽은 팔도 함께 흔들려요. "
              "당김 손잡이를 올려 걸면 링크가 막대 오른쪽 끝을 들어요. 홈이 핀 위로 빠지면 막대만 오가고 팔은 멈춰요.",
    steps=[
        f"꼬치를 {SK_POST} mm {len(H_POST)}개, {SK_O} mm 1개, {SK_BK} mm 2개, {SK_LP} mm 3개, {SK_STOP} mm 3개로 잘라 사포로 다듬고, 4 mm 고리 4개를 뽑아 둬요.",
        f"{SK_STOP} mm 꼬치 2개를 {', '.join(H_STOP)} 구멍에, {SK_BK} mm 꼬치 2개를 {H_BL}, {H_BU} 구멍에 끝까지 꽂아요. {H_BL} 에 뒤 받침을, {H_BU} 에 뒤 막이를 눌러 끼워요.",
        f"{SK_PIN} mm 꼬치를 팔 아래 구멍에 뒤 끝이 맞게 눌러 끼워 팔 핀을 만들어요. {SK_O} mm 꼬치를 {H_O} 구멍에 끝까지 꽂고 팔을 통이 앞으로 오게 걸어요.",
        f"{SK_LP} mm 꼬치를 당김 막대 아래 구멍에 앞면에서 2 mm 들어가게 눌러 끼우고 뒤에서 링크와 4 mm 고리를 끼워요. 다른 {SK_LP} mm 꼬치를 편심 막대 오른쪽 끝에 뒤로 2 mm 나오게 끼우고, 링크 아래 눈과 4 mm 고리를 앞에서 끼워요.",
        f"덮개를 엎어 놓고 크랭크를 통이 왼쪽 큰 구멍으로 가게 넣어요. 당김 막대의 홈 두 개를 혀 두 개에 끼우고(갈고리는 선반 왼쪽) 머리는 윗벽 틈 밖으로 내요. 남은 {SK_LP} mm 꼬치를 크랭크 구멍에 눌러 끼우고, 편심 막대의 왼쪽 눈과 4 mm 고리를 끼워요. 돌림 손잡이 팔은 앞에서 눌러 끼워요.",
        f"덮개를 뒤판에 대면서 편심 막대의 아래로 열린 홈이 팔 핀에 얹히게 해요. {SK_POST} mm 꼬치 {len(H_POST)}개를 {', '.join(H_POST)} 구멍에 끝까지 꽂아요.",
        "팔 통의 육각 돌기에 바늘을 아래로 향하게 끼우고 마지막 4 mm 고리를 눌러 끼워요.",
        "돌림 손잡이를 돌려 바늘이 흔들리는지 봐요. 당김 손잡이를 끝까지 올려 오른쪽으로 밀고 살짝 내려 걸어요. 다시 돌리면 막대만 움직여요. 풀 때는 살짝 올려 왼쪽으로 밀고 내려요.",
    ],
    ask=["당김 손잡이를 올리면 왜 팔이 멈출까요?",
         "막대를 드는 곳은 오른쪽 끝인데 홈은 왜 함께 들릴까요?",
         "홈의 아래쪽을 넓게 벌려 둔 까닭은 무엇일까요?"],
    simplify=[
        "원본의 편심 원판과 띠쇠 대신, 크랭크 핀이 막대 왼쪽 눈을 돌려요.",
        "원본에는 걸어 두는 곳이 그려져 있지 않아요. 당김 막대 옆의 갈고리가 덮개 속 선반에 얹히게 했어요.",
        "원본의 당김 막대 안내 대신, 덮개 속 혀 두 개와 뒤 받침이 막대를 곧게 오르내리게 해요.",
        "원본에는 덮개가 없어요. 여기서는 손가락이 끼지 않게 좁은 창 덮개를 씌우고, 팔이 너무 멀리 못 가게 멈춤 꼬치를 두었어요.",
        "팔은 덮개 속에 있고, 앞의 빨간 바늘이 팔과 똑같이 움직여요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 손잡이 팔과 바늘을 앞으로 세게 잡아당기면 빠질 수 있어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def pts(s):
        return arm_engaged(s[0]) if s[2] is None else s[2]

    def pin(s):
        p = pin_at(pts(s))
        return [np.array((p[0] + a, p[1] + b, ZPIN[1] + 0.05)) for a in (-1.5, 0.0, 1.5) for b in (-1.5, 0.0, 1.5)]

    def on_rod(s, x, y, z):
        a, e = pose(s[0], s[1])[0], ecc(s[0])
        return np.array((e[0] + math.cos(a) * x - math.sin(a) * y, e[1] + math.sin(a) * x + math.cos(a) * y, z))

    def gab(s):
        return [on_rod(s, LG + a, b, ZR[1] + 0.05) for a in (-9.0, -6.0, 6.0, 9.0) for b in (0.0, 3.0, 6.0, 9.0)]

    def rod(s):
        return [on_rod(s, x, b, ZR[1] + 0.05) for x in np.arange(-2.0, 104.0, 5.0) for b in (-4.0, 3.0, 5.0)]

    def link(s):
        a, (dx, dy), _ = pose(s[0], s[1])
        r = eye_at(s[0], a)
        d = (BX + dx, D0 + dy)
        return [np.array((r[0] + (d[0] - r[0]) * t + a_, r[1] + (d[1] - r[1]) * t, ZL[1] + 0.05)) for t in np.arange(0.15, 0.9, 0.08) for a_ in (-2.0, 0.0, 2.0)]

    def needle(s):
        a = pts(s) * DEG
        return [np.array((O[0] + r * math.sin(a), O[1] - r * math.cos(a), ZF[1] + 0.05)) for r in (15.0, 18.0, 21.0, 24.0)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.8, 6.4), (0.0, 1.75, 0.0), (-10.0, 100.0, 10.0), 50.0)
    poses = [(float(t), sl, None if sl == 0.0 else 0.0) for sl in (0.0, SL_END) for t in (0.0, 90.0, 180.0, 270.0)]
    return X.seen({"바늘(굽은 팔)": needle, "팔 핀": pin, "갭 둘레": gab, "편심 막대": rod, "링크": link}, solids, poses, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_O, *H_STOP, H_BL, H_BU, *H_POST]
    rows.add("자리: 꼬치가 뒤판 구멍에, 덮개가 뒤판 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in holes)
             and COV[0] >= K.BOARD_X[0] and COV[2] <= K.BOARD_X[1] and COV[1] >= K.BASE_TOP and COV[3] <= K.BOARD_Y[1],
             f"팔 축 {H_O}, 멈춤 {', '.join(H_STOP)}, 뒤 받침 {H_BL}, {H_BU}, 덮개 꼬치 {', '.join(H_POST)}")
    ths = [float(v) for v in np.linspace(0.0, 360.0, 73)]
    stl, str_ = stop_angles()
    swing = max(arm_engaged(t) for t in ths) - min(arm_engaged(t) for t in ths)
    held = [pin_gap_full(t, 0.0, arm_engaged(t)) for t in ths]
    # 핀이 1.2 mm 어긋나면 갭 벽에 닿음
    catch = max(min(pin_gap_full(t, 0.0, arm_engaged(t) + s * math.degrees(1.2 / LA)) for t in ths[::6]) for s in (-1, 1))
    rows.add("요점 1: 물렸을 때 핀이 갭 속에 있어 막대를 따라 팔이 흔들림", min(held) >= 0.0 and catch < 0.0 and swing > 10.0,
             f"한 바퀴 핀과 갭 틈 {min(held):.2f} 이상, 핀이 1.2 mm 어긋나면 갭 벽에 닿음. 편심 핀이 도는 지름 {2 * E:g} mm, 팔 흔들림 {swing:.1f}도")
    reach = max(abs(stl), abs(str_))
    phis = [float(v) for v in np.linspace(stl, str_, 9)]
    free = min(pin_gap_full(t, SL_END, p) for t in ths for p in phis)
    lifted = all(pose(t, SL_END)[2] for t in ths)
    gl = [eye_y - YR for eye_y in (ecc(t)[1] + LG * math.sin(pose(t, SL_END)[0]) for t in ths)]
    rows.add("요점 2: 손잡이를 걸면 핀이 갭에서 빠져 막대만 오가고 팔은 멈춤", lifted and free > 0.5,
             f"손잡이가 {jpos(SL_END)[1]:g} mm 올라간 채 막대 갭이 {min(gl):.1f}에서 {max(gl):.1f} mm 들림. 팔이 두 멈춤 사이 어디 있어도 핀과 막대 틈 {free:.2f} mm 이상")
    rows.add("팔 멈춤: 두 꼬치가 팔을 흔들림보다 조금 넓은 데서 막음", -8.5 <= stl < -swing / 2 - 0.5 and swing / 2 + 0.5 < str_ <= 8.5
             and max(abs(arm_engaged(t)) for t in ths) < min(-stl, str_) - 0.5, f"왼쪽 {-stl:.1f}도, 오른쪽 {str_:.1f}도에서 닿음. 물려 흔들릴 때 가장 큰 각 {max(abs(arm_engaged(t)) for t in ths):.1f}도")
    need = E + LA * math.sin(reach * DEG)
    half = MOUTH - PR - 0.3
    runs = [lower_run(t, p) for t in ths[::6] for p in (stl, stl / 2, 0.0, str_ / 2, str_)]
    low = min(g for r in runs for _, _, g in r)
    end = max(abs(LA * math.sin(r[-1][1] * DEG) - LA * math.sin(arm_engaged(t) * DEG)) for t, r in zip([t for t in ths[::6] for _ in range(5)], runs))
    rows.add("다시 물림: 팔이 멈춤 사이 어디에 걸려 있어도, 어느 크랭크 자리에서 내려도 벌린 입이 핀을 잡아 갭에 들임", half >= need and low > -0.05 and end < GAB - PR + 0.45,
             f"입 반폭 {MOUTH:g} 에서 핀 반지름과 0.3 을 뺀 {half:.1f} mm 가 팔과 막대의 가장 큰 어긋남 {need:.1f} mm 이상. 내리는 길 {len(runs)}가지의 가장 작은 틈 {low:.2f} mm, 끝에서 갭 가운데와 {end:.2f} mm")
    # 노치
    ok_path = all(tongue_rect(TX - jpos(float(v))[0], TY[i] - jpos(float(v))[1]).within(bar_slot(i).buffer(0.01)) for i in (0, 1) for v in np.linspace(0, SL_END, 121))
    led = ledge_plan()
    at = lambda dx, dy: affinity.translate(tooth_plan(), dx, dy).intersection(led).area        # noqa: E731
    latched = UP - DROP
    stuck = [x for x in np.linspace(0.0, SHIFT, 51) if at(float(x), latched) > 0.01]            # 걸린 높이에서 옆 자리마다 입술에 걸리나
    sits = at(SHIFT, latched - 0.2) > 0.1
    frees = max(at(float(x), UP) for x in np.linspace(0.0, SHIFT, 51)) < 1e-6 and max(at(0.0, float(y)) for y in np.linspace(0.0, UP, 83)) < 1e-6
    tilt = math.degrees(math.atan(PLAY_T[0] / (LEDGE_Y - TY[0])))
    rows.add("노치: 당김 막대가 ㄱ자 길을 끝까지 가고, 걸린 높이에서 옆으로 밀어서는 선반 입술에 걸려 안 빠짐(올려야 풀림), 처져 기우는 각 2도 아래",
             ok_path and sits and frees and len(stuck) > 0 and max(stuck) >= SHIFT - 0.5 and tilt < 2.0,
             f"올림 {UP:g}, 옆 {SHIFT:g}, 내려앉음 {DROP:g} mm. 걸린 높이에서 왼쪽으로 {SHIFT - max(stuck) if stuck else 0:.1f} mm 가면 이의 발이 입술(높이 {LIP_H:g})에 닿음. 올림 끝에서는 안 닿음. 이는 선반 위에 얹히고 아래 혀가 홈 끝에 닿아 섬(기울 수 있는 각 {tilt:.1f}도)")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2) + ["window_probe()", "top_probe()"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(덮개 밖: 뒤판, 바닥판, 덮개와 윗벽 틈, 돌림 팔과 손잡이, 바늘, 당김 손잡이. 덮개 안은 창 검사)")
    deep, npt = J["window_probe()"]
    inner = max(ZB[1], ZR[1], ZDP[1], ZC1)
    wmax = max(g.buffer(-SLOT_W / 2 - 0.05).area for g in windows())
    low_y, tgap = J["top_probe()"]
    rows.add("덮개 안으로 손가락이 못 듦: 창에 밀어 넣어도 움직이는 것에 못 닿고, 윗벽 틈은 눌린 손가락(지름 7.5)이 윗벽을 못 지나감", deep > inner + 3.0 and wmax < 1e-6 and tgap < 2 * BALL_R and low_y > COV[3] - WALL_T,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 가는 손가락 끝이 창 {npt}자리에서 가장 깊이 z {deep:.1f}(움직이는 것 맨 앞 z {inner:g}). 윗벽 틈이 한쪽 0.3 크게 뚫렸을 때 옆 틈 가장 넓게 {tgap:.1f} mm(손가락 끝 공 지름 {2 * BALL_R:g}), 손가락 끝이 가장 낮게 y {low_y:.1f}(윗벽 y {COV[3] - WALL_T:g}에서 {COV[3]:g})")
    rows.stress(stress_rows(), note="바늘 끝을 한 손 50 뉴턴으로 붙들고 돌리는 힘과 손잡이를 옆, 앞뒤로 50 뉴턴 미는 힘")
    foot = box(*COV)
    top = lambda c, r, z: [(c[0] + r * a, c[1] + r * b, z) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]     # noqa: E731
    grip = [(BX + a + jx, y + jy, ZB[1]) for a in (-HEAD_W / 2, 0.0, HEAD_W / 2) for y in (HEAD_B, HEAD_T) for jx, jy in ((0.0, 0.0), (0.0, UP), (SHIFT, UP - DROP))]
    pull = X.anchor_pull(foot, post_c(), {"돌림 손잡이": top(C, R_KN, ZKN), "당김 손잡이": grip})
    rows.pegs(pull, len(H_POST))
    poses = [(t, 0.0, None) for t in ths[::2]] + [(t, SL_END, p) for t in ths[::2] for p in (stl + 0.15, 0.0, str_ - 0.15)]
    poses += [(t, float(sl), pushed(t, float(sl), 0.0) if sl > 0 else None) for t in (0.0, 90.0, 180.0, 270.0) for sl in np.linspace(0, SL_END, 31)]
    poses += [(t, sl, p) for t in (0.0, 90.0, 180.0) for sl, p, _ in lower_run(t, stl + 0.15, 25)]
    poses += [(t, sl, p) for t in (0.0, 180.0, 270.0) for sl, p, _ in lower_run(t, str_ - 0.15, 25)]
    v, who, n = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(물려 돌릴 때, 분리해 돌릴 때, 올리고 내릴 때)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    z = (0, 0, 1)
    sub = sum((m[k] for k in ("크랭크", "크랭크 핀", "크랭크 고리", "손잡이 원판", "편심 막대", "링크", "아래 핀", "아래 고리", "위 핀", "위 고리", "당김 막대")), S0["덮개"])
    order = [*((f"멈춤 꼬치 {h}", S0[f"멈춤 꼬치 {h}"], z, 30.0) for h in H_STOP), ("받침 꼬치", S0["받침 꼬치"], z, 30.0), ("막이 꼬치", S0["막이 꼬치"], z, 30.0),
             ("뒤 받침", S0["뒤 받침"], z, 30.0), ("뒤 막이", S0["뒤 막이"], z, 30.0), ("팔 축 꼬치", S0["팔 축 꼬치"], z, 50.0),
             ("팔", m["팔"] + m["팔 핀"], z, 45.0), ("덮개 묶음", sub, z, 45.0),
             *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 35.0) for h in H_POST), ("바늘", m["바늘"], z, 20.0), ("팔 축 고리", S0["팔 축 고리"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    sd = movers((90.0, SL_END, 0.0))
    st = {"팔 앞(고리)": X.first_stop(m["팔"] + m["바늘"], [S0["팔 축 고리"]], z), "막대 앞(링크가 당김 막대에, 왼쪽은 크랭크에)": X.first_stop(m["편심 막대"] + m["아래 핀"] + m["아래 고리"] + m["링크"], [m["당김 막대"], m["크랭크"]], z),
          "막대 뒤(팔과 크랭크 고리)": X.first_stop(m["편심 막대"], [m["크랭크 고리"], m["팔"]], (0, 0, -1)),
          "당김 막대 앞(혀 밑동)": X.first_stop(m["당김 막대"], [S0["덮개"]], z), "당김 막대 뒤(받침과 막이)": X.first_stop(m["당김 막대"], [S0["뒤 받침"], S0["뒤 막이"]], (0, 0, -1)),
          "걸린 막대 뒤": X.first_stop(sd["당김 막대"], [S0["뒤 받침"], S0["뒤 막이"]], (0, 0, -1)),
          "링크 앞(고리)": X.first_stop(m["링크"], [m["아래 고리"], m["당김 막대"]], z), "링크 뒤(고리)": X.first_stop(m["링크"], [m["위 고리"], m["편심 막대"]], (0, 0, -1)),
          "크랭크 앞(통)": X.first_stop(m["크랭크"], [S0["덮개"]], z), "크랭크 뒤(손잡이 팔)": X.first_stop(m["손잡이 원판"], [S0["덮개"]], (0, 0, -1))}
    rows.add("안 빠짐: 고리, 덮개의 혀 밑동과 통, 당김 막대, 뒤 받침과 손잡이 팔이 막음", all(t < 2.5 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치, 고리, 받침은 마찰로 버팀")
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "손잡이 팔과 바늘을 앞으로 50 뉴턴으로 잡아당기면 눌러 끼운 육각 돌기와 고리가 빠질 수 있음(부러지거나 끼는 일은 아님)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 합이 300 세제곱 cm 아래", sum(vol.values()) < 300, f"합 {sum(vol.values()):.0f}: " + ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    rows.add("꼬치 길이 5 mm 단위, 고리와 부품 속까지 닿음", all(q["len"] % 5 == 0 for q in SKEWERS) and -K.BOARD_T + SK_O >= Z_RING + 3.0 and -K.BOARD_T + SK_POST <= Z1
             and ZCP[1] - ZCP[0] == SK_LP and ZRP[1] - ZRP[0] == SK_LP and ZDP[1] - ZDP[0] == SK_LP and ZPIN[1] - ZPIN[0] == SK_PIN,
             f"덮개 {SK_POST} mm(끝 {-K.BOARD_T + SK_POST}), 팔 축 {SK_O} mm(끝 {-K.BOARD_T + SK_O}, 고리 {Z_RING}에서), 받침 {SK_BK} mm 2개, 멈춤 {SK_STOP} mm 2개(끝 {-K.BOARD_T + SK_STOP}), 핀 {SK_LP} mm 3개, {SK_PIN} mm 1개")
    used = sum(q["count"] for q in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    assert SK_STOP == SK_PIN
    ok = not wrong and used == 19 and 5 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 개수와 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {named ^ set(holes)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"cover": ("#dbeafe", "#1e3a8a"), "rod": ("#f59e0b", "#92400e"), "arm": ("#94a3b8", "#334155"), "bar": ("#4f86c6", "#1e3a5f"),
       "disc": ("#cbd5e1", "#475569"), "needle": ("#dc4a3a", "#7f1d1d"), "link": ("#16a34a", "#14532d"), "ring": ("#dbe3ec", "#64748b"), "crank": ("#e8c25a", "#8a6a1a")}


def front(s):
    th, sl, phi = s
    phi = arm_engaged(th) if phi is None else phi
    a, (dx, dy), _ = pose(th, sl)
    e, r = ecc(th), eye_at(th, a)
    d = (BX + dx, D0 + dy)
    atO = lambda g: affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *O)          # noqa: E731
    lean, foot = link_pose(r, d)
    return {"arm": atO(arm_plan()), "pin": circ(PR, pin_at(phi)),
            "rod": affinity.translate(affinity.rotate(rod_plan(), math.degrees(a), origin=(0, 0)), *e),
            "link": affinity.translate(affinity.rotate(link_plan(), lean, origin=(0, 0)), *foot),
            "bar": affinity.translate(bar_plan(), dx, dy), "needle": atO(needle_plan()),
            "disc": affinity.translate(affinity.rotate(disc_plan().difference(hexa()), th, origin=(0, 0)), *C), "knob": circ(KN_R, (C[0] + R_KN * math.cos(th * DEG), C[1] + R_KN * math.sin(th * DEG))),
            "cover": plate_plan().difference(box(NECK_SLOT[0], COV[3] - WALL_T, NECK_SLOT[1], COV[3] + 1)),
            "crank": circ(CR_R, C), "cpin": circ(PR, e), "rpin": circ(PR, r), "dpin": circ(PR, d),
            "tongue": unary_union([tongue_rect(TX, y) for y in TY] + [ledge_plan()]),
            "stops": unary_union([circ(PR, K.hole(h)) for h in H_STOP])}


def ring_2d(c):
    return circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c))


def draw_assembly():
    f = K.Fig(1900, 940)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(덮개를 비치게 그림)", "h", "start", px=True)
    f.text(20, 52, "왼쪽: 막대의 홈이 핀을 물고 팔을 흔듦. 오른쪽: 당김 손잡이를 걸어 막대를 들면 팔은 멈춤", "s", "start", px=True)
    for cx, s, cap in ((560, (90.0, 0.0, None), "연결"), (1420, (45.0, SL_END, 0.0), "분리(걸림)")):
        f.at(cx, 890, 3.2)
        f.board()
        f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        g = front(s)
        f.path(g["arm"], *COL["arm"], 1.0)
        f.path(g["stops"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["rod"], *COL["rod"], 1.0)
        f.path(g["pin"], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["link"], *COL["link"], 1.0)
        f.path(g["bar"], *COL["bar"], 1.0)
        f.path(g["tongue"], *COL["cover"], 1.0)
        f.path(g["crank"], *COL["crank"], 1.0)
        for k in ("cpin", "rpin", "dpin"):
            f.path(g[k], "#c8a165", "#6b4f2a", 1.0)
        f.path(g["cover"], *COL["cover"], 1.0, 0.28)
        f.path(g["disc"], *COL["disc"], 1.0, 0.45)
        f.path(g["knob"], *COL["disc"], 1.0)
        f.path(g["needle"], *COL["needle"], 1.0)
        for h in (*H_POST, H_O):
            f.skewer_end(*K.hole(h), name="")
        f.path(ring_2d(O), *COL["ring"], 1.0)
        for h in H_POST:
            f.text(K.hole(h)[0], K.hole(h)[1] + 6.5, h, "hn")
        f.text(O[0] - 15, O[1] + 4, H_O, "hn")
        f.text(0, 222, cap, "t")
    f.at(560, 890, 3.2)
    f.label(C[0], C[1] + 10, -122, 105, "돌림 손잡이", "end", "s")
    f.label(-20, YR - 4, -40, 13, "편심 막대(왼쪽 끝은 두 가닥)", "middle", "s")
    f.label(O[0] + 2, O[1] - 44, 30, 20, "팔 핀과 갭", "start", "s")
    f.label(O[0] - 6, O[1] + 4, -40, 125, "바늘(속의 굽은 팔과 함께)", "end", "s")
    f.label(BX + 2, D0 - 13, 85, 60, "링크", "start", "s")
    f.label(BX + HEAD_W / 2 - 3, HEAD_B + 5, 85, HEAD_B + 2, "당김 손잡이", "start", "s")
    f.label(TX, TY[0] + 2, 85, TY[0], "덮개 혀와 홈", "start", "s")
    f.label(XR + TOOTH_W + 6, LEDGE_Y - 3, 85, LEDGE_Y - 18, "노치(선반)", "start", "s")
    f.arc_arrow(C[0], C[1], 30.0, 40.0, 140.0)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0
    at = {"cover": (260, 370), "rod": (790, 200), "bar": (1170, 320), "arm": (1420, 240), "link": (1520, 440),
          "crank": (620, 520), "disc": (850, 560), "needle": (1040, 590), "back-low": (1310, 580), "back-top": (1470, 640)}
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
    K.notes(f, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_POST} mm {len(H_POST)}개, {SK_O} mm 1개, {SK_BK} mm 2개, {SK_LP} mm 3개, {SK_STOP} mm 3개.", "멈춤 고리 4 mm 4개(공통 파일). 사서 더할 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    blocks = [box(*block_solid(i).bounding_box()[0:2], *block_solid(i).bounding_box()[3:5]) for i in (0, 1)]
    base = [*blocks, g["stops"]]
    arm = [g["arm"].difference(g["pin"])]
    pulls = [g["bar"], g["link"], g["rod"]]
    sub = [g["cover"], g["bar"], g["link"], g["rod"], g["disc"], g["knob"]]
    need = [g["needle"], ring_2d(O)]
    sk1 = [*H_STOP, H_BL, H_BU]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=base, sk=sk1),
        dict(cap=T[2], old=base, new=arm, sk=[H_O], sk_old=sk1),
        dict(cap=T[3], old=[], new=pulls),
        dict(cap=T[4], new=sub, old=[]),
        dict(cap=T[5], old=[*base, *arm], new=sub, sk=list(H_POST), sk_old=[H_O]),
        dict(cap=T[6], old=sub, new=need, sk_old=[H_O, *H_POST]),
        dict(cap=T[7], old=[*sub, *need], sk_old=[H_O, *H_POST], spin=[(C[0], C[1], 30.0, 40.0, 140.0)], arrows=[(BX, HEAD_T + 3, BX, HEAD_T + 20)]),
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
        dict(text=T[1], add=[*[sk_(SK_STOP, h, S_[f"멈춤 꼬치 {h}"]) for h in H_STOP], sk_(SK_BK, H_BL, S_["받침 꼬치"]), sk_(SK_BK, H_BU, S_["막이 꼬치"]),
                             pr("back-low", S_["뒤 받침"]), pr("back-top", S_["뒤 막이"])]),
        dict(text=T[2], add=[sk_(SK_O, H_O, S_["팔 축 꼬치"]), pr("arm", m["팔"]), sk_(SK_PIN, "팔 핀", m["팔 핀"])]),
        dict(text=T[3], add=[pr("bar", m["당김 막대"]), sk_(SK_LP, "위 핀", m["위 핀"]), pr("link", m["링크"]), rg(4, m["위 고리"]), pr("rod", m["편심 막대"]), sk_(SK_LP, "아래 핀", m["아래 핀"]), rg(4, m["아래 고리"])]),
        dict(text=T[4], add=[pr("cover", S_["덮개"]), pr("crank", m["크랭크"]), sk_(SK_LP, "크랭크 핀", m["크랭크 핀"]), rg(4, m["크랭크 고리"]), pr("disc", m["손잡이 원판"])]),
        dict(text=T[5], add=[sk_(SK_POST, h, S_[f"덮개 꼬치 {h}"]) for h in H_POST]),
        dict(text=T[6], add=[pr("needle", m["바늘"]), rg(4, S_["팔 축 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
