# 156 홈 있는 벨 크랭크(구멍판 방식) — 도는 원판의 크랭크 핀이 벨 크랭크(꺾인 지레)의 긴 홈 속을 미끄러지며 지레를 좌우로 흔들고,
# 지레의 짧은 팔 끝에 매단 막대가 세로 안내틀 속 블록을 위아래로 곧게 왕복시킨다. 핀이 받침점에 가까울 때 빨리, 멀 때 천천히 흔들려 빠르기가 고르지 않다.
# 3D 모델 src/mm507/models/m156.ts, 키트 src/mm507/kit/k155.ts(K156·state156·slottedBellCrank156)·k092.ts, 설계표 docs/mm507-sheets/156.md.
# 좌표(mm). x 오른쪽 +, y 위 +(책상 0), d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0). 3D 모델(×50)의 약 1.3배.
#
# 원본과 같은 것: 부품 구성(민 원판 + 크랭크 핀, 한 몸 벨 크랭크, 매단 막대, 안내틀, 블록), 앞뒤 순서(원판·안내틀, 벨 크랭크, 매단 막대),
#   크랭크 : 축 사이 거리, 짧은 팔 : 축 사이 거리, 두 팔이 직각, 한 바퀴에 한 번 왕복, 지레가 흔들리는 각(원본 55.9도).
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 축 둘이 구멍 자리(I13·K9)에 오도록 축 사이 (20, 40), 크랭크 21. 매단 막대를 0.6 단위 비례(41)보다 긴 50 으로(막대가 덜 기울어 블록이 덜 끼임).
#   · 블록을 길게(34), 안내틀 홈을 막대 바로 뒤 높이로 올리고 45도 비스듬한 턱으로 앞을 잡음(서포트 없이).
#   · 크랭크 핀을 앞으로 이어 손잡이 꼬치를 꽂음. 두 축은 받침틀 한 몸 굴대.
import io
import math
from functools import lru_cache
from itertools import combinations

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 156
NAME = "홈 있는 벨 크랭크"
MODEL = "m156"
DEG = math.pi / 180.0

# ═════════════════ 모델 값(원판 중심 기준, 단위 50 mm) ═════════════════
U = K.UNIT
M_R, M_E, M_PIV = 0.42 * U, 0.31 * U, (0.231 * U, -0.6195 * U)
M_D = math.hypot(*M_PIV)           # 두 축 사이 33.06
M_A, M_ROD, M_STROKE = 0.655 * U, 0.6 * U, 0.581 * U
M_SWING = 55.9

# ═════════════════ 자리 ═════════════════
O_H, P_H, T_HS = "I13", "K9", ("K2", "S2", "R11")
O, P = K.hole(O_H), K.hole(P_H)    # (−20, 140) (0, 100)
TS = [K.hole(h) for h in T_HS]     # 받침틀을 뒤판에 붙잡는 꼬치 셋
GX = 37.0                          # 세로 안내선
D_OP = math.dist(O, P)

# ═════════════════ 앞에서 본 치수 ═════════════════
E = 21.0                           # 크랭크 반지름
A = 44.3                           # 짧은 팔
L = 50.0                           # 매단 막대 핀 사이
RD = 31.0                          # 원판 반지름
R_PIN = 5.5                        # 크랭크 핀
S_GAP = 0.18                       # 핀과 홈 틈(한쪽)
S_HALF = R_PIN + S_GAP
S_LO, S_HI = D_OP - E - 3.5, D_OP + E + 3.5    # 홈 양 끝 둥근 부분의 중심(받침점에서)
W_FL = 9.0                         # 홈 양옆 살
ARM_H = S_HALF + W_FL              # 홈 난 팔 반폭
W_TIP = 6.0                        # 홈 끝 살
HUB_R = 12.0                       # 벨 크랭크 허브
R_EYE = 8.0                        # 눈
ARM_ROOT = 10.0                    # 짧은 팔 뿌리 반폭
ROD_H = 5.0                        # 매단 막대 반폭
R_COL = 9.5                        # 크랭크 핀 밑동
HUB_O = 10.5                       # 원판 허브
R_CAP = 10.5                       # 넓은 고리

# ═════════════════ 앞뒤(d) 쌓기 ═════════════════
CLR = 0.3                          # 굴대와 구멍 지름 차
PT = 4.0                           # 받침틀 판
JO, JP = 13.0, 16.0                # 원판 굴대, 벨 크랭크 굴대 지름
BO, BP = JO + CLR, JP + CLR
COL_O = 5.3                        # 원판 뒤 받침 목 앞면
DB, DT = 5.6, 5.6
DF = DB + DT                       # 원판 앞 11.2
DH = 15.8                          # 원판 허브 앞
CAP0, CAP_T = DH + 0.3, 2.0        # 넓은 고리 16.1~18.1
LB, LT = 23.4, 6.0
LF = LB + LT                       # 벨 크랭크 앞 29.4
COL_P, R_COLP = 7.3, 11.0           # 벨 크랭크 굴대 밑동(앞면, 반지름)
LHB = COL_P + 0.3
BOSS = 17.4                        # 눈 뒤 돋움 뒤끝(위 핀 꼬치를 깊이 물게)
LIP = 2.0
LIP_HOLE = K.SKEWER_D + 1.0
COLT = 21.0                        # 핀 밑동 앞끝
STF = LF + 1.0                     # 핀 앞끝 30.4
RING_T, RG = 2.0, 0.3
RB, RT = LF + 0.4, 4.0
RF = RB + RT                       # 매단 막대 29.8~33.8
OJ_TIP, PJ_TIP = DH - 0.3, LF - LIP - 0.3
D_RING = {"P": LF + RG, "E": RF + RG, "B": RF + RG}
TH = 12.0                          # 받침틀을 잡는 꼬치 자리 돋움 앞면

# 안내틀·블록
BW, NW = 20.0, 16.0                # 블록 반폭(뒤), 목 반폭(앞)
BK0, BKS, BKT = 22.0, 26.4, 32.0   # 블록 뒷면, 비스듬한 면이 시작하는 높이, 양 날개 앞
BKF = LF                           # 블록 가운데 바닥(매단 막대가 놓이는 면)
TRO = 12.5                         # 가운데 골 반폭
BUP, BDN = 6.0, 28.0               # 핀에서 블록 위·아래 끝
G_SIDE, G_SLOPE = 0.25, 0.35       # 블록과 안내틀 틈(옆, 비스듬한 앞 턱에 수직)
LEDGE = BK0 - 0.3                  # 안내틀 턱 앞면
RO_ = 26.5                         # 안내틀 바깥 반폭
RAIL_IN, LEDGE_IN = 20.5, 14.0
RAIL_T = 33.0
RAIL_Y0, RAIL_Y1 = 22.0, 89.6

# 꼬치
SK_BACK = K.BOARD_T + 2.0
SK_LEN = dict(O=30, P=45, T=20, E=25, B=20)
B_SK0 = BK0                        # 블록 꼬치 뒤끝
H_LEN = 40
H_D0 = 19.0
H_TIP = H_D0 + H_LEN               # 59
HAND_N = 10.0
FINGER_D, FINGER_LEN, FINGER_GAP = 16.0, 15.0, 13.2


# ═════════════════ 기본 도구 ═════════════════
def _pt(c, r, deg):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def _slices(g):
    return [q for q in (g.geoms if hasattr(g, "geoms") else [g]) if not q.is_empty]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1):
    r = K.SKEWER_D / 2
    return mf.Manifold.cylinder(d1 - d0, r, r, 48).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    return K.prism(circ(K.RING_OD / 2, x, y).difference(circ(K.RING_D / 2, x, y)), d0, d0 + t)


def _prism_y(poly_xd, y0, y1):
    """가로(x)·앞뒤(d) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(poly_xd, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


# ═════════════════ 움직임(닫힌 식 — 원본 state156·guidedRod 와 같음) ═════════════════
def state(phi, s=0.0, do=(0.0, 0.0), dp=(0.0, 0.0), e=0.0, dx=0.0):
    """핀 각 phi(도, 반시계). s: 홈 틈을 쓰는 쪽(-1~1), do·dp: 원판·지레가 굴대에서 비킨 거리, e: 막대 양 끝 틈으로 길어진 길이, dx: 블록이 안내틀에서 옆으로 비킨 거리.
    돌려줌: (핀 x·y, 지레 각(도, 홈 난 팔 방향), 받침점에서 핀까지, 눈 x·y, 블록 핀 y)"""
    c = _pt((O[0] + do[0], O[1] + do[1]), E, phi)
    p = (P[0] + dp[0], P[1] + dp[1])
    sl = math.dist(c, p)
    lev = math.degrees(math.atan2(c[1] - p[1], c[0] - p[0]) + s * math.asin(S_GAP / sl))
    ey = _pt(p, A, lev - 90.0)
    return c, lev, sl, ey, ey[1] - math.sqrt((L + e) ** 2 - (GX + dx - ey[0]) ** 2)


def rod_ang(ey, y):
    return math.degrees(math.atan2(y - ey[1], GX - ey[0]))


@lru_cache(None)
def cycle(step=1):
    return [state(k * step) for k in range(int(360 / step))]


_YS = [q[4] for q in cycle()]
Y_LO, Y_HI = min(_YS), max(_YS)
PH_LO, PH_HI = _YS.index(Y_LO), _YS.index(Y_HI)    # 블록이 가장 낮을·높을 때 핀 각
STROKE = Y_HI - Y_LO
SWING = max(q[1] for q in cycle()) - min(q[1] for q in cycle())
_LV = [q[1] for q in cycle()]
_DEAD = (_LV.index(min(_LV)), _LV.index(max(_LV)))    # 지레가 되돌아서는 핀 각
UP_DEG = (PH_HI - PH_LO) % 360     # 반시계로 돌릴 때 올라가는 구간
DN_DEG = 360 - UP_DEG


# ═════════════════ 부품 ═════════════════
def disc_plan():
    return circ(RD, n=192)


@lru_cache(None)
def disc_local():
    """민 원판(축 = 원점, 핀 = +x)"""
    m = K.prism(disc_plan(), DB, DF) + K.prism(circ(HUB_O), DF - 0.01, DH)
    m = m + K.prism(circ(R_COL, E, 0), DF - 0.01, COLT) + K.prism(circ(R_PIN, E, 0), COLT - 0.01, STF)
    return m - K.prism(circ(BO / 2), DB - 1, DH + 1) - K.prism(K.fit_hole(E, 0), H_D0, STF + 1)


def disc_solid(phi, do=(0.0, 0.0), dd=0.0):
    return disc_local().rotate((0, 0, phi)).translate((O[0] + do[0], O[1] + do[1], dd))


def handle_solid(phi, do=(0.0, 0.0), dd=0.0):
    x, y = _pt((O[0] + do[0], O[1] + do[1]), E, phi)
    return _sk(x, y, H_D0 + dd, H_TIP + dd)


def cap_plan():
    return circ(R_CAP).difference(circ(K.RING_D / 2))


def cap_solid():
    return affinity_translate(cap_plan(), O, CAP0, CAP0 + CAP_T)


def affinity_translate(g, c, d0, d1):
    return K.prism(affinity.translate(g, *c), d0, d1)


def bell_plan():
    """벨 크랭크(받침점 = 원점, 홈 난 팔 = +x, 짧은 팔 = -y)"""
    tip = S_HI + S_HALF + W_TIP
    arm = box(0.0, -ARM_H, tip, ARM_H).intersection(circ(tip, n=256)).buffer(-4.0).buffer(4.0)
    arm = unary_union([arm, box(0.0, -ARM_H, 20.0, ARM_H)]).intersection(box(0, -40, 200, 40))
    root = Polygon([(0, -HUB_R), (0, HUB_R), (S_LO - 6.0, ARM_H), (S_LO - 6.0, -ARM_H)])
    arm = unary_union([arm.intersection(box(S_LO - 6.0, -40, 200, 40)), root])
    short = Polygon([(-ARM_ROOT, 0), (ARM_ROOT, 0), (R_EYE - 1.5, -A + 4), (-R_EYE + 1.5, -A + 4)])
    g = unary_union([arm, short, circ(HUB_R), circ(R_EYE, 0, -A)])
    return g.buffer(5.0, 16).buffer(-5.0, 16).simplify(0.004)


def slot_plan():
    return LineString([(S_LO, 0), (S_HI, 0)]).buffer(S_HALF, 48)


@lru_cache(None)
def bell_local():
    m = K.prism(bell_plan().difference(unary_union([slot_plan(), K.fit_hole(0, -A)])), LB, LF) + K.prism(circ(HUB_R - 0.05), LHB, LF - 1.0) + K.prism(circ(R_EYE - 0.05, 0, -A).difference(K.fit_hole(0, -A)), BOSS, LF - 1.0)
    return m - K.prism(circ(BP / 2), LHB - 1, LF - LIP) - K.prism(circ(LIP_HOLE / 2), LHB - 1, LF + 1)


def bell_solid(lev, dp=(0.0, 0.0), dd=0.0):
    return bell_local().rotate((0, 0, lev)).translate((P[0] + dp[0], P[1] + dp[1], dd))


def rod_plan():
    """매단 막대(눈 = 원점, 아래 핀 = +x)"""
    g = unary_union([circ(R_EYE), circ(R_EYE, L, 0), box(0, -ROD_H, L, ROD_H)]).buffer(3.0, 16).buffer(-3.0, 16)
    return g.difference(unary_union([K.turn_hole(), K.turn_hole(L, 0)]))


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), RB, RF)


def rod_solid(ey, ang, dd=0.0):
    return rod_local().rotate((0, 0, ang)).translate((ey[0], ey[1], dd))


def block_sec():
    """블록 단면(x = 안내선에서, d)"""
    w = Polygon([(-BW, BK0), (BW, BK0), (BW, BKS), (NW, BKS + BW - NW), (NW, BKT), (-NW, BKT), (-NW, BKS + BW - NW), (-BW, BKS)])
    return w.difference(box(-TRO, BKF, TRO, BKT + 5))


@lru_cache(None)
def block_local():
    return _prism_y(block_sec(), -BDN, BUP) - K.prism(K.fit_hole(), BK0 - 1, BKF + 1)


def block_solid(y, dx=0.0, dd=0.0):
    return block_local().translate((GX + dx, y, dd))


def rail_sec():
    """안내틀 단면(x = 안내선에서, d): 뒤 턱은 45도 받침 위에, 앞은 45도 비스듬한 턱"""
    k = G_SLOPE * math.sqrt(2.0) - G_SIDE
    x1, x2 = BW + G_SIDE, NW + G_SIDE
    c0 = LEDGE - 2.0 - (RAIL_IN - LEDGE_IN)
    half = [(RAIL_IN, 0.0), (RAIL_IN, c0), (LEDGE_IN, LEDGE - 2.0), (LEDGE_IN, LEDGE), (x1, LEDGE), (x1, BKS + k), (x2, BKS + k + BW - NW), (x2, RAIL_T + 5)]
    cav = Polygon(half + [(-x, z) for x, z in reversed(half)])
    return box(-RO_, PT - 0.01, RO_, RAIL_T).difference(cav)


def base_plan():
    g = [box(GX - RO_, RAIL_Y0, GX + RO_, RAIL_Y1), circ(14.0, *P), circ(13.0, *O), LineString([O, P]).buffer(9.0),
         LineString([P, (GX - 8, RAIL_Y1 - 10)]).buffer(9.0), LineString([P, TS[0], (GX, TS[0][1])]).buffer(8.0), LineString([(GX, TS[1][1]), TS[1]]).buffer(8.0), LineString([(GX + 12, RAIL_Y1 - 14), TS[2]]).buffer(8.0)]
    g = unary_union(g).buffer(4.0).buffer(-4.0)
    g = g.difference(box(GX - 9.0, RAIL_Y0 + 10, GX + 9.0, RAIL_Y1 - 10).buffer(2.0))      # 안내틀 안쪽 창(뒤판이 보임)
    for h in [O, P] + TS:
        g = g.difference(K.fit_hole(*h))
    return g


@lru_cache(None)
def base_solid():
    m = K.prism(base_plan(), 0.0, PT)
    m = m + _prism_y(rail_sec(), RAIL_Y0, RAIL_Y1).translate((GX, 0, 0))
    for c, d, tip in ((O, JO, OJ_TIP), (P, JP, PJ_TIP)):
        m = m + K.prism(circ(d / 2, *c).difference(K.fit_hole(*c)), PT - 0.01, tip)
    m = m + K.prism(circ(HUB_O, *O).difference(K.fit_hole(*O)), PT - 0.01, COL_O)
    m = m + K.prism(circ(R_COLP, *P).difference(K.fit_hole(*P)), PT - 0.01, COL_P)
    for c in TS:
        m = m + K.prism(circ(5.5, *c).difference(K.fit_hole(*c)), PT - 0.01, TH)
    return m


def _to_bed(m, flip=False):
    if flip:
        m = m.rotate((180.0, 0.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _base_print():
    return _to_bed(base_solid())


def _disc_print():
    return _to_bed(disc_local())


def _bell_print():
    return _to_bed(bell_local(), flip=True)


def _rod_print():
    return _to_bed(rod_local())


def _block_print():
    return _to_bed(block_local())


def _cap_print():
    return _to_bed(K.prism(cap_plan(), 0.0, CAP_T))


PARTS = [
    dict(file="156-base.stl", label="받침틀(판 + 굴대 둘 + 세로 안내틀, 한 몸)", count=1, make=_base_print, pose="평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(받침(서포트) 없이 뽑혀요)"),
    dict(file="156-disc.stl", label="원판(크랭크 핀 + 허브, 한 몸)", count=1, make=_disc_print, pose="평평한 뒷면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요(받침 없이 뽑혀요)"),
    dict(file="156-bell.stl", label="홈 난 벨 크랭크(두 팔 + 긴 통, 한 몸)", count=1, make=_bell_print, pose="평평한 앞면(가운데 구멍이 작은 쪽)을 바닥에 놓고 긴 통이 위로 서게 뽑아요(받침 없이 뽑혀요)"),
    dict(file="156-rod.stl", label="매단 막대", count=1, make=_rod_print, pose="납작하게 눕혀 뽑아요(받침 없이 뽑혀요)"),
    dict(file="156-block.stl", label="미끄럼 블록", count=1, make=_block_print, pose="넓고 평평한 뒷면을 바닥에 놓고 뽑아요(받침 없이 뽑혀요)"),
    dict(file="156-cap.stl", label="넓은 고리(원판 멈춤)", count=1, make=_cap_print, pose="납작하게 눕혀 뽑아요(받침 없이 뽑혀요)"),
]
SKEWERS = [
    dict(len=SK_LEN["O"], count=1, use="원판 축 꼬치(굴대 속을 지나 뒤판에 꽂히고 넓은 고리를 받쳐요)", at=[O_H]),
    dict(len=SK_LEN["P"], count=1, use="벨 크랭크 축 꼬치(굴대 속을 지나 뒤판에 꽂히고 얇은 고리를 받쳐요)", at=[P_H]),
    dict(len=SK_LEN["T"], count=len(T_HS), use="받침틀을 뒤판에 붙잡는 꼬치", at=list(T_HS)),
    dict(len=SK_LEN["E"], count=1, use="위 핀(벨 크랭크 짧은 팔 끝 구멍에 꽂아 매단 막대를 걸어요)", at=[]),
    dict(len=SK_LEN["B"], count=1, use="아래 핀(블록 구멍에 꽂아 매단 막대를 걸어요)", at=[]),
    dict(len=H_LEN, count=1, use="손잡이(원판의 크랭크 핀 가운데 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewers():
    return {f"{h} 꼬치": _sk(*K.hole(h), -SK_BACK, SK_LEN[k] - SK_BACK) for k, h in (("O", O_H), ("P", P_H)) + tuple(("T", h) for h in T_HS)}


def rings():
    return {"넓은 고리": cap_solid(), f"{P_H} 고리": _ring(*P, D_RING["P"])}


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    return {"받침틀": base_solid(), **skewers(), **rings(), "뒤판": board_slab(), "바닥판": base_slab()}


def movers(phi, s=0.0, do=(0.0, 0.0), dp=(0.0, 0.0), e=0.0, dx=0.0, dd=(0.0, 0.0, 0.0, 0.0)):
    """dd: 원판·벨 크랭크·막대·블록의 앞뒤 밀림"""
    c, lev, sl, ey, y = state(phi, s, do, dp, e, dx)
    m = {"원판": disc_solid(phi, do, dd[0]), "손잡이 꼬치": handle_solid(phi, do, dd[0]), "벨 크랭크": bell_solid(lev, dp, dd[1]),
         "위 핀 꼬치": _sk(ey[0], ey[1], BOSS + dd[1], BOSS + SK_LEN["E"] + dd[1]), "위 핀 고리": _ring(ey[0], ey[1], D_RING["E"] + dd[1]),
         "블록": block_solid(y, dx, dd[3]), "아래 핀 꼬치": _sk(GX + dx, y, B_SK0 + dd[3], B_SK0 + SK_LEN["B"] + dd[3]), "아래 핀 고리": _ring(GX + dx, y, D_RING["B"] + dd[3])}
    # 막대 가운데를 두 핀 가운데에 맞춤(e 만큼의 틈을 양 끝이 반씩)
    a = math.atan2(y - ey[1], GX + dx - ey[0])
    gap = math.hypot(y - ey[1], GX + dx - ey[0]) - L
    m["매단 막대"] = rod_solid((ey[0] + math.cos(a) * gap / 2, ey[1] + math.sin(a) * gap / 2), math.degrees(a), dd[2])
    return m


# ═════════════════ 힘 ═════════════════
Z_S = (LB + LF) / 2                # 핀이 홈을 미는 높이
Z_R = (RB + RF) / 2                # 매단 막대 높이
R_SK = K.SKEWER_D / 2


def _cr(a, b):
    return a[0] * b[1] - a[1] * b[0]


def _fric(n, vrel, mu):
    """법선 n 으로 미는 쪽이 받는 쪽에 주는 힘(법선 1): 미는 쪽이 받는 쪽에 대해 미끄러지는 방향 vrel 로 마찰"""
    t = np.array([-n[1], n[0]])
    return n + mu * (1.0 if float(vrel @ t) >= 0 else -1.0) * t


def contact(phi, sgn):
    """핀이 홈 벽을 미는 곳: (점 q, 법선, 미끄럼 속도, 지레 각속도, 눈, 블록 y, 블록이 가는 쪽) — 속도는 원판 1 라디안마다(sgn 1 반시계, −1 시계)"""
    c, lev, sl, ey, y = state(phi)
    h = 1e-3
    lv2, y2 = state(phi + h)[1], state(phi + h)[4]
    w = sgn * (lv2 - lev) / h
    vy = sgn * (y2 - y)
    u = np.array([math.cos(lev * DEG), math.sin(lev * DEG)])
    n = np.array([-u[1], u[0]]) * (1.0 if w > 0 else -1.0)
    q = np.array(c) + n * R_PIN
    rot = lambda om, r: om * np.array([-r[1], r[0]])   # noqa: E731
    return q, n, rot(sgn, q - np.array(O)) - rot(w, q - np.array(P)), w, np.array(ey), y, (1.0 if vy > 0 else -1.0)


def lever_need(q1, f1, q2, f2, mu):
    """지레: q1 에서 힘 N·f1 이 밀고 q2 에서 힘 f2 가 버틸 때 돌기 시작하는 N(굴대 마찰 포함). 잠기면 None"""
    P_ = np.array(P)
    m1, m2 = _cr(q1 - P_, f1), _cr(q2 - P_, f2)
    sg = 1.0 if m1 > 0 else -1.0
    m1, m2 = m1 * sg, m2 * sg
    r = JP / 2
    if m1 - mu * r * np.hypot(*f1) <= 1e-9:
        return None
    N = 0.0
    for _ in range(300):
        N2 = max(0.0, (-m2 + mu * r * float(np.hypot(*(N * f1 + f2)))) / m1)
        if abs(N2 - N) < 1e-9:
            break
        N = N2
    return N


# 블록이 안내틀에 닿는 12곳(안내선에서 x, 핀에서 y, d)과 안내틀이 블록을 미는 방향: 뒤 턱, 옆 벽, 앞 비스듬한 턱
_S2 = math.sqrt(0.5)


def guide_contacts(y):
    up, dn = min(BUP, RAIL_Y1 - y), BDN
    p, n = [], []
    for yy in (up, -dn):
        for x in (-1.0, 1.0):
            p += [(x * (BW + LEDGE_IN) / 2, yy, BK0), (x * BW, yy, (BK0 + BKS) / 2), (x * (BW + NW) / 2, yy, BKS + (BW - NW) / 2)]
            n += [(0.0, 0.0, 1.0), (-x, 0.0, 0.0), (-x * _S2, 0.0, -_S2)]
    return np.array(p), np.array(n)


GAP_SETS = np.array([[a, b, c] * 4 for a in (0.1, 0.3) for b in (0.1, G_SIDE) for c in (0.1, G_SLOPE)])
_IDX = np.array(list(combinations(range(12), 5)))


def guide_net(q, f, c, pts, nrm, v, mu, extra=None):
    """미끄럼 블록의 입체 균형(glm 이 짠 함수를 고쳐 씀: 힘 순서와 돌림힘 기준을 바로잡음). 점 q 에 힘 f 가 걸리고 v 쪽으로 미끄러질 때 (남는 미는 힘, 접촉 힘 12개)의 목록.
    닿는 곳 다섯을 고르는 모든 짝을 풀고, 그 가운데 틈이 있는 블록이 실제로 닿는 짝(틈 곱하기 힘의 합이 가장 작은 것)을 틈 크기 8가지마다 고름. extra: (점, 힘) 하나 더"""
    r, n = pts[_IDX] - c, nrm[_IDX]
    M = np.stack([n[..., 0], n[..., 2], r[..., 1] * n[..., 2] + v * mu * r[..., 2], r[..., 2] * n[..., 0] - r[..., 0] * n[..., 2], -v * mu * r[..., 0] - r[..., 1] * n[..., 0]], axis=-2)
    m, ff = np.cross(q - c, f), np.array(f, float)
    if extra is not None:
        m, ff = m + np.cross(extra[0] - c, extra[1]), ff + extra[1]
    b = -np.array([ff[0], ff[2], m[0], m[1], m[2]])
    ok = np.abs(np.linalg.det(M)) > 1e-6
    N = np.linalg.solve(M[ok], np.broadcast_to(b[:, None], (int(ok.sum()), 5, 1)))[..., 0]
    fe = (N >= -1e-9).all(1)
    if not fe.any():
        return []
    N, idx, out = N[fe], _IDX[ok][fe], []
    for g in GAP_SETS:
        k = int(np.argmin((N * g[idx]).sum(1)))
        full = np.zeros(12)
        full[idx[k]] = N[k]
        out.append((v * ff[1] - mu * N[k].sum(), full))
    return out


def rod_forces(ey, y, v, mu):
    """막대가 블록을 미는 단위 힘(양 끝 핀 마찰로 힘의 줄이 기우는 세 경우)"""
    d = np.array([GX - ey[0], y - ey[1]]) / L
    d = d if d[1] * v > 0 else -d
    a = math.asin(min(1.0, 2 * mu * R_SK / L))
    return [np.array([d[0] * math.cos(k * a) - d[1] * math.sin(k * a), d[0] * math.sin(k * a) + d[1] * math.cos(k * a)]) for k in (-1, 0, 1)]


def locked(phi, sgn, mu, part=None):
    """핀-홈, 벨 크랭크 굴대, 막대 양 끝 핀, 블록-안내틀 12곳, 원판 굴대의 마찰을 모두 mu 로 놓고 손잡이로 움직일 수 없으면 True"""
    q, n, vr, w, ey, y, v = contact(phi, sgn)
    if part in (None, "블록이 안내틀에 낌", "지레가 안 돎"):
        pts, nrm = guide_contacts(y)
        c = np.array([0.0, (BUP - BDN) / 2, (BK0 + BKT) / 2])
        f1 = _fric(n, vr, mu)
        for f in rod_forces(ey, y, v, mu):
            if part != "지레가 안 돎":
                r = guide_net(np.array([0.0, 0.0, Z_R]), np.array([f[0], f[1], 0.0]), c, pts, nrm, v, mu)
                if not r or min(x[0] for x in r) <= 0:
                    return True
            if part != "블록이 안내틀에 낌" and lever_need(q, f1, ey, -f, mu) is None:
                return True
    if part in (None, "원판이 안 돎"):
        f1 = _fric(n, vr, mu)
        m = -_cr(q - np.array(O), f1) * -sgn
        if E - mu * JO / 2 <= 0 or m <= 0:            # 손 힘 돌림힘이 굴대 마찰보다 작거나, 접촉 힘이 도는 것을 막는 쪽이 아님
            return E - mu * JO / 2 <= 0
    return False


@lru_cache(None)
def lock_scan():
    """{힘 길: (잠기기 시작하는 마찰 계수, 핀 각, 도는 쪽)}: 두 방향, 5도마다, 가장 나쁜 자리 둘레는 1도마다"""
    def mu_of(phi, sgn, part):
        lo, hi = 0.0, 4.0
        for _ in range(11):
            m = (lo + hi) / 2
            if locked(phi, sgn, m, part):
                hi = m
            else:
                lo = m
        return lo
    out = {}
    for part, st in (("블록이 안내틀에 낌", 6), ("지레가 안 돎", 5), ("원판이 안 돎", 15)):
        best = (9.0, 0, 0)
        for sgn in (1, -1):
            for k in range(0, 360, st):
                v = mu_of(k + 0.5, sgn, part)
                if v < best[0]:
                    best = (v, k + 0.5, sgn)
        for k in range(-5, 6):
            v = mu_of(best[1] + k, best[2], part)
            if v < best[0]:
                best = (v, best[1] + k, best[2])
        out[part] = best
    return out


# ═════════════════ 응력(손 10 뉴턴) ═════════════════
MU_S = (0.2, 0.3, 0.5)
LIM_V, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
KT = 1.5                           # 모서리 응력 집중
KT_S = 1.2                         # 홈 끝(반지름 5.75 로 둥긂) 응력 집중


def hand_d():
    return H_TIP - FINGER_LEN / 2


def w_ring(d, di=0.0):
    return math.pi * (d ** 4 - di ** 4) / (32.0 * d)


W_SK = w_ring(K.SKEWER_D)


@lru_cache(None)
def held_cases():
    """손 10 뉴턴으로 손잡이를 돌리는데 블록을 다른 손이 꽉 잡은 경우: 1도마다(멈추는 자리 둘레는 0.1도마다), 두 방향, 마찰 0.2·0.3·0.5.
    [(phi, sgn, mu, q, 핀이 지레를 미는 힘 F, 눈, 막대가 블록을 미는 힘 F2, 블록 y, 받침점에서 핀까지)]"""
    T = HAND_N * E
    fine = sorted({round(PH_ + j * 0.1, 1) % 360 for PH_ in (PH_LO, PH_HI, *_DEAD) for j in range(-30, 31)})     # 힘이 커지는 자리(막대·지레가 멈추는 둘레 3도)는 0.1도마다
    out = []
    for sgn in (1, -1):
        for phi in [k + 0.5 for k in range(360)] + fine:
            q, n, vr, w, ey, y, v = contact(phi, sgn)
            vs = sgn * np.array([-(q[1] - O[1]), q[0] - O[0]])      # 지레가 서 있으므로 핀 속도가 곧 미끄럼 속도
            d = np.array([GX - ey[0], y - ey[1]]) / L
            for mu in MU_S:
                f = _fric(n, vs, mu)
                F = T / abs(_cr(q - np.array(O), f)) * f
                F2 = d * (_cr(q - np.array(P), F) / _cr(ey - np.array(P), d))
                out.append((phi, sgn, mu, q, F, ey, F2, y, math.dist(_pt(O, E, phi), P)))
    return out


def slot_frame(F, xa, x0, x1, w, H, t, n=48, Eo=2000.0):
    """홈 양옆 두 살을 한쪽 끝은 물리고 다른 끝은 단단히 이어진 틀로 보고 푼 굽힘 응력의 가장 큰 값. 옆 힘 F 가 한쪽 살의 xa 에만 걸림"""
    ar, iz, le = w * t, t * w ** 3 / 12, (x1 - x0) / n
    k = np.zeros((6, 6))
    k[np.ix_([0, 3], [0, 3])] = Eo * ar / le * np.array([[1, -1], [-1, 1]])
    k[np.ix_([1, 2, 4, 5], [1, 2, 4, 5])] = Eo * iz / le ** 3 * np.array([[12, 6 * le, -12, 6 * le], [6 * le, 4 * le * le, -6 * le, 2 * le * le], [-12, -6 * le, 12, -6 * le], [6 * le, 2 * le * le, -6 * le, 4 * le * le]])
    nd = 6 * (n + 1)
    dof = lambda b, i: [3 * (b * (n + 1) + i) + j for j in range(3)]   # noqa: E731
    KK, f, T = np.zeros((nd, nd)), np.zeros(nd), np.zeros((nd, 6 * (n - 1) + 3))
    xa = min(max(xa, x0), x1 - 1e-9)
    e0 = int((xa - x0) / le)
    xi = (xa - x0) / le - e0
    fe = F * np.array([0, 1 - 3 * xi ** 2 + 2 * xi ** 3, le * (xi - 2 * xi ** 2 + xi ** 3), 0, 3 * xi ** 2 - 2 * xi ** 3, le * (xi ** 3 - xi ** 2)])
    c = 0
    for b in (0, 1):
        for i in range(n):
            d = dof(b, i) + dof(b, i + 1)
            KK[np.ix_(d, d)] += k
        for i in range(1, n):
            for j in dof(b, i):
                T[j, c] = 1
                c += 1
        ux, uy, r = dof(b, n)
        T[ux, -3], T[ux, -1], T[uy, -2], T[r, -1] = 1, (-H / 2 if b == 0 else H / 2), 1, 1
    f[dof(0, e0) + dof(0, e0 + 1)] += fe
    u = T @ np.linalg.solve(T.T @ KK @ T, T.T @ f)
    best = 0.0
    for b in (0, 1):
        for i in range(n):
            g = k @ u[dof(b, i) + dof(b, i + 1)] - (fe if b == 0 and i == e0 else 0)
            best = max(best, *(abs(g[h]) / ar + abs(g[h + 2]) / (w * w * t / 6) for h in (0, 3)))
    return best


@lru_cache(None)
def _frame_unit(xa):
    return slot_frame(1.0, xa, S_LO, S_HI, W_FL, 2 * S_HALF + W_FL, LT)


def pin_in_hole(a, d):
    """깊이 d 인 구멍에 꽂힌 핀을 구멍 입구에서 a 떨어진 곳에서 힘 1 로 옆으로 밀 때(구멍 벽 누름이 깊이를 따라 곧게 바뀜):
    (핀 굽힘 모멘트의 가장 큰 값, 구멍 입구에서 벽을 누르는 길이당 힘)"""
    al, be = (6 * a + 4 * d) / d ** 2, (12 * a + 6 * d) / d ** 3
    x = 2.0 / (be * d)
    return a + x - al * x * x / 2 + be * x ** 3 / 6, al


@lru_cache(None)
def stress_table():
    """힘 길마다 가장 큰 응력: {이름: (응력, 한도, 어디)}"""
    out = {}

    def put(nm, v, lim, at):
        if nm not in out or v > out[nm][0]:
            out[nm] = (float(v), lim, at)

    hd = hand_d()
    w_o, w_p, w_pin, w_col = w_ring(JO, K.FIT_D), w_ring(JP, K.FIT_D), w_ring(2 * R_PIN, K.FIT_D), w_ring(2 * R_COL)
    nmax = 0.0
    c0 = np.array([0.0, (BUP - BDN) / 2, (BK0 + BKT) / 2])
    for i, (phi, sgn, mu, q, F, ey, F2, y, sl) in enumerate(held_cases()):
        at = f"블록을 잡고 {'반시계' if sgn > 0 else '시계'} 방향으로 돌림, 핀 {phi:.0f}도, 마찰 {mu:g}"
        nmax = max(nmax, np.hypot(*F))
        hf = HAND_N * np.array(_pt((0, 0), 1.0, phi + 90.0 * sgn))
        put("원판 굴대 뿌리", np.hypot(*(-F * (Z_S - COL_O) + hf * (hd - COL_O))) / w_o, LIM_V, at)
        put("원판 받침 목", np.hypot(*(-F * (Z_S - PT) + hf * (hd - PT))) / w_ring(2 * HUB_O, K.FIT_D), LIM_V, at)
        put("크랭크 핀", np.hypot(*(-F * (Z_S - COLT) + hf * (hd - COLT))) / w_pin, LIM_V, at)
        mr = np.hypot(*(-F * (Z_S - DF) + hf * (hd - DF)))
        put("크랭크 핀 밑동 뿌리", mr / w_col, LIM_V, at)
        put("원판 판(핀이 비트는 굽힘)", KT * mr / ((2 * R_COL + 2 * DT) * DT ** 2 / 6.0), LIM_P, at)
        # 벨 크랭크 굴대: 핀 힘(높이 Z_S)과 막대 반력(높이 Z_R)
        put("벨 크랭크 굴대 뿌리", np.hypot(*(F * (Z_S - COL_P) - F2 * (Z_R - COL_P))) / w_p, LIM_V, at)
        put("벨 크랭크 굴대 밑동", np.hypot(*(F * (Z_S - PT) - F2 * (Z_R - PT))) / w_ring(2 * R_COLP, K.FIT_D), LIM_V, at)
        fn = abs(_cr((q - np.array(P)) / np.hypot(*(q - np.array(P))), F))
        put("홈 양옆 살", KT_S * (fn * _frame_unit(round(sl, 0)) + abs(np.hypot(*F) ** 2 - fn ** 2) ** 0.5 / (W_FL * LT)), LIM_P, at)
        put("홈 난 팔 뿌리", KT * fn * (sl - HUB_R) / (LT * (2 * HUB_R) ** 2 / 6.0), LIM_P, at)
        ea = (ey - np.array(P)) / A
        for s_ in (HUB_R, 24.0, A - R_EYE):
            hw = ARM_ROOT + (R_EYE - 1.5 - ARM_ROOT) * s_ / (A - 4.0)
            put("짧은 팔", KT * abs(_cr(ea, F2)) * (A - s_) / (LT * (2 * hw) ** 2 / 6.0) + abs(float(ea @ F2)) / (LT * 2 * hw), LIM_P, at)
        f2 = float(np.hypot(*F2))
        put("짧은 팔이 막대 쪽으로 비틀림", KT * f2 * (Z_R - Z_S) / (2 * (R_EYE - 1.5) * LT ** 2 / 6.0), LIM_P, at)
        for nm, dep in (("위 핀", LF - BOSS), ("아래 핀", BKF - B_SK0)):
            m_, pr = pin_in_hole(Z_R - LF, dep)
            put(f"{nm} 꼬치", f2 * m_ / W_SK, LIM_SK, at)
            put(f"{nm} 구멍 벽 누름", f2 * pr / K.FIT_D, LIM_P, at)
        put("매단 막대 눈 둘레", KT * f2 / (2 * (R_EYE - K.TURN_D / 2) * RT), LIM_P, at)
        # 막대가 눌려 휘는 힘(좌굴)은 양 끝 핀, 두께 4, 폭 10 으로 약 420 뉴턴이라 넉넉함
        put("매단 막대 누름", f2 / (2 * ROD_H * RT), LIM_P, at)
        if i % 9 == 0 or f2 > 40.0 and i % 3 == 0:
            pts, nrm = guide_contacts(y)
            for hold in ((0.0, -BDN, BKF), (BW - 3, -BDN, BKS), (-BW + 3, -BDN, BKS), (0.0, BUP, BKF)):     # 손이 블록 끝을 잡는 자리
                for _net, N in guide_net(np.array([0.0, 0.0, Z_R]), np.array([F2[0], F2[1], 0.0]), c0, pts, nrm, 1.0, 0.0, (np.array(hold), np.array([0.0, -F2[1], 0.0])))[-1:]:
                    for j in range(12):
                        if N[j] <= 0:
                            continue
                        kind, zc = j % 3, pts[j][2]
                        ln = zc - PT                       # 벽 길이: 닿은 곳에서 45도로 퍼짐(한쪽으로만)
                        wall = RO_ - RAIL_IN
                        if kind == 0:
                            put("안내틀 뒤 턱", KT * N[j] * 3.0 / (8.0 * 4.0 ** 2 / 6.0), LIM_V, at)
                        else:
                            m_ = N[j] * (1.0 if kind == 1 else _S2) * ln + (N[j] * _S2 * (RO_ - wall / 2 - abs(pts[j][0])) if kind == 2 else 0.0)
                            put("안내틀 벽 뿌리", m_ / (ln * wall ** 2 / 6.0), LIM_V, at)
                            if kind == 2:
                                th = RAIL_T - (BKS + BW - NW)
                                put("안내틀 앞 턱", KT * N[j] * _S2 * (BW - NW) / 2 / (8.0 * (th + (BW - NW) / 2) ** 2 / 6.0), LIM_V, at)
    out["_N"] = (nmax, 0, "")
    put("손잡이 꼬치", HAND_N * (hd - STF) / W_SK, LIM_SK, "손잡이 끝을 옆으로 10 뉴턴")
    dep = STF - H_D0
    put("손잡이 구멍 벽 누름", 6.0 * HAND_N * (hd - STF + dep / 2) / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep), LIM_V, "손잡이 끝을 옆으로 10 뉴턴")
    i_sk = math.pi * K.SKEWER_D ** 4 / 64
    for nm, dj, w_, sk in (("원판 굴대 뿌리", JO, w_o, "원판"), ("벨 크랭크 굴대 뿌리", JP, w_p, "벨 크랭크")):
        i_j = math.pi * (dj ** 4 - K.FIT_D ** 4) / 64
        put("굴대 속 꼬치", 15000.0 * i_sk / (15000.0 * i_sk + 2000.0 * i_j) * out[nm][0] * w_ / W_SK, LIM_SK, f"{sk} 굴대와 함께 휨")
    return out


# ═════════════════ 받침틀이 들뜨려 할 때 꼬치를 뽑는 힘(n134·n153 과 같은 셈) ═════════════════
PEG_PULL = 15.0
PEGS = [O, P] + TS


def peg_pull_multi(poly, pegs, loads):
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for a, b in zip(pts, pts[1:] + pts[:1]):
        a3, b3 = np.array([*a, 0.0]), np.array([*b, 0.0])
        e = (b3 - a3) / np.linalg.norm(b3 - a3)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a3, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a3[:2], nrm)), 0.0) for h in pegs]
        best = max(best, M * max(ds) / sum(d * d for d in ds))
    return best


@lru_cache(None)
def peg_worst():
    poly, hd, r = base_plan(), hand_d(), 0.7071
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (r, r, 0), (-r, r, 0), (r, -r, 0), (-r, -r, 0)]
    per = {}

    def put(nm, loads):
        per[nm] = max(per.get(nm, 0.0), peg_pull_multi(poly, PEGS, loads))
    for k in range(0, 360, 30):
        c, lev, sl, ey, y = state(k)
        for dv in dirs:
            F = tuple(HAND_N * np.array(dv, float))
            put("손잡이에 손 10 뉴턴", [((*c, hd), F)])
            put("홈 난 팔 끝에 손 10 뉴턴", [((*_pt(P, S_HI, lev), Z_S), F)])
            for yy in (y + BUP, y - BDN):
                put("블록 끝에 손 10 뉴턴", [((GX, yy, (BK0 + BKT) / 2), F)])
    for phi, sgn, mu, q, F, ey, F2, y, sl in held_cases():
        t = HAND_N * np.array(_pt((0, 0), 1.0, phi + 90.0 * sgn))
        put("블록을 잡고 돌림", [((*_pt(O, E, phi), hd), (t[0], t[1], 0.0)), ((GX, y - BDN, BKT), (0.0, -F2[1], 0.0))])
    return per


# ═════════════════ 닫히는 틈(n130·n153 과 같은 셈) ═════════════════
@lru_cache(None)
def pinch():
    """쌍마다 틈의 가장 작은·큰 값과, 손가락이 들어가는 틈이 닫히며 12 mm(손가락이 4분의 1 눌림)를 지날 때 누르는 힘 = 손 돌림힘 나누기 틈이 줄어드는 빠르기.
    틈 = 앞에서 본 거리와 앞뒤 거리를 함께 본 빈틈(앞뒤로 겹치는 두 부품은 앞에서 본 거리 그대로). 두 방향 모두"""
    bl, rd = bell_plan(), rod_plan().union(circ(3, 0, 0)).union(circ(3, L, 0))
    rail = [box(GX - RO_, RAIL_Y0, GX - NW - G_SIDE, RAIL_Y1), box(GX + NW + G_SIDE, RAIL_Y0, GX + RO_, RAIL_Y1)]
    fixed = {"안내틀 왼 벽": (rail[0], 0, RAIL_T), "안내틀 오른 벽": (rail[1], 0, RAIL_T), "벨 크랭크 축 고리": (circ(5, *P), D_RING["P"], D_RING["P"] + RING_T), "벨 크랭크 축 꼬치": (circ(R_SK, *P), LF, SK_LEN["P"] - SK_BACK),
             "넓은 고리": (circ(R_CAP, *O), CAP0, CAP0 + CAP_T), "원판": (circ(RD, *O), DB, DF), "원판 허브": (circ(HUB_O, *O), DB, DH), "바닥판": (box(-120, 0, 120, K.BASE_TOP), 0, 63), "벨 크랭크 통": (circ(HUB_R, *P), LHB, LF),
             "받침틀 판": (base_plan(), 0, PT)}
    fr = []
    n = 180
    for k in range(n):
        c, lev, sl, ey, y = state(2.0 * k)
        fr.append({"핀 밑동": (circ(R_COL, *c), DF, COLT), "손잡이와 핀": (circ(R_PIN, *c), COLT, H_TIP),
                   "벨 크랭크": (affinity.translate(affinity.rotate(bl, lev, origin=(0, 0)), *P), LB, LF), "매단 막대": (affinity.translate(affinity.rotate(rd, rod_ang(ey, y), origin=(0, 0)), *ey), RB, RF),
                   "블록": (box(GX - BW, y - BDN, GX + BW, y + BUP), BK0, BKT), "위 핀": (circ(5, *ey), RF, BOSS + SK_LEN["E"]), "아래 핀": (circ(5, GX, y), RF, B_SK0 + SK_LEN["B"]), **fixed})
    mv = ["핀 밑동", "손잡이와 핀", "벨 크랭크", "매단 막대", "블록", "위 핀", "아래 핀"]
    skip = {("핀 밑동", "손잡이와 핀"), ("핀 밑동", "원판"), ("핀 밑동", "원판 허브"), ("핀 밑동", "넓은 고리"), ("손잡이와 핀", "넓은 고리"), ("손잡이와 핀", "원판"), ("손잡이와 핀", "원판 허브"), ("벨 크랭크", "벨 크랭크 통"), ("벨 크랭크", "벨 크랭크 축 고리"), ("벨 크랭크", "벨 크랭크 축 꼬치"), ("핀 밑동", "받침틀 판")}
    out, th = [], HAND_N * E
    for i, a in enumerate(mv):
        for b in mv[i + 1:] + list(fixed):
            if (a, b) in skip:
                continue
            d = []
            for f in fr:
                (pa, a0, a1), (pb, b0, b1) = f[a], f[b]
                d.append(math.hypot(pa.distance(pb), max(0.0, b0 - a1, a0 - b1)))
            lo, hi = min(d), max(d)
            kind = "못 들어감" if hi < FINGER_D else ("안 닫힘" if lo >= FINGER_GAP else "닫힘")
            f12, at = 0.0, None
            if kind == "닫힘":
                for j in range(n):
                    u, w = d[j], d[(j + 1) % n]
                    if (u - 12.0) * (w - 12.0) <= 0 and u != w and th * 2.0 * DEG / abs(u - w) > f12:
                        f12, at = th * 2.0 * DEG / abs(u - w), 2 * j
            out.append(dict(a=a, b=b, min=lo, max=hi, kind=kind, f12=f12, at=at))
    return out


# ═════════════════ 헛도는 양 ═════════════════
C_J = CLR / 2                      # 굴대 틈(한쪽)
C_R = K.TURN_D - K.FIT_D + (K.FIT_D - K.SKEWER_D)      # 막대 양 끝 구멍의 틈을 합친 길이 변화(한쪽 0.2 씩 둘)


@lru_cache(None)
def y_band(phi, n=24):
    """핀 각 phi 에서 모든 틈을 다 썼을 때 블록 핀의 가장 낮은·높은 자리(glm 이 짠 함수)"""
    k = 2.0 * math.pi * np.arange(n) / n
    dr = C_J * np.stack([np.cos(k), np.sin(k)], axis=1)
    V = np.array(_pt(O, E, phi)) + dr[:, None, :] - (np.array(P) + dr[None, :, :])
    pv = np.array(P) + dr[None, :, :]
    lev = np.arctan2(V[..., 1], V[..., 0])[..., None] + np.array([-1.0, 1.0]) * np.arcsin(S_GAP / np.linalg.norm(V, axis=-1))[..., None]
    eye = pv[:, :, None, :] + A * np.stack([np.sin(lev), -np.cos(lev)], axis=-1)
    y = eye[..., 1][..., None] - np.sqrt((L + np.array([-C_R, C_R])) ** 2 - (GX - eye[..., 0])[..., None] ** 2)
    return float(y.min()), float(y.max())


@lru_cache(None)
def idle():
    """돌리다가 거꾸로 돌릴 때 블록이 다시 움직이기까지 헛도는 각: [(핀 각, 헛도는 각)] 5도마다 두 방향. 블록은 마찰로 그 자리에 선다고 봄"""
    out = []
    for sgn in (1, -1):
        for k in range(0, 360, 5):
            up = (state(k + sgn * 0.1)[4] - state(k)[4]) > 0
            y0 = y_band(k)[0 if up else 1]              # 밀려 올라가던 중이면 틈만큼 뒤처져 낮은 자리
            a = 0.0
            while a < 120:
                lo, hi = y_band(round(k - sgn * a, 3))
                if y0 < lo - 0.02 or y0 > hi + 0.02:
                    break
                a += 0.5
            out.append((k, sgn, a))
    return out


@lru_cache(None)
def solid_band(phi):
    """y_band 를 실제 입체로 잼(glm 이 짠 함수): 틈 끝까지 비킨 원판·벨 크랭크 입체가 닿을 때까지 지레를 돌리고, 막대 구멍이 두 꼬치에 닿을 때까지 블록 핀을 옮김"""
    dirs = [(math.cos(i * math.pi / 4) * 0.98 * C_J,
             math.sin(i * math.pi / 4) * 0.98 * C_J) for i in range(8)]
    cand = []
    for do in dirs:
        for dp in dirs:
            pin = _pt((O[0] + do[0], O[1] + do[1]), E, phi)
            p = (P[0] + dp[0], P[1] + dp[1])
            dx, dy = pin[0] - p[0], pin[1] - p[1]
            lev0 = math.degrees(math.atan2(dy, dx))
            drot = math.degrees(math.asin(S_GAP / math.hypot(dx, dy)))
            for side in (-1, 1):
                eye_y = _pt(p, A, lev0 + side * drot - 90)[1]
                cand.append((eye_y, side, do, dp, p, lev0))
    low = min(cand, key=lambda c: c[0])
    high = max(cand, key=lambda c: c[0])
    out = []
    for which, pick in ((-1, low), (1, high)):
        _, side, do, dp, p, lev0 = pick
        lo, hi = 0.0, 3.0
        for _ in range(14):
            mid = 0.5 * (lo + hi)
            lev = lev0 + side * mid
            if _vol(disc_solid(phi, do), bell_solid(lev, dp)) < 1e-4:
                lo = mid
            else:
                hi = mid
        eye_x, eye_y = _pt(p, A, lev0 + side * lo - 90)
        y0 = eye_y - math.sqrt(L * L - (GX - eye_x) ** 2)

        def _fits(u):
            y = y0 + which * u
            a = math.atan2(y - eye_y, GX - eye_x)
            g = math.hypot(GX - eye_x, y - eye_y) - L
            rod = rod_solid((eye_x + math.cos(a) * g / 2,
                             eye_y + math.sin(a) * g / 2), math.degrees(a))
            return (_vol(rod, _sk(eye_x, eye_y, RB - 1, RF + 1)) < 1e-4 and
                    _vol(rod, _sk(GX, y, RB - 1, RF + 1)) < 1e-4)
        lo, hi = 0.0, 1.5
        for _ in range(16):
            mid = 0.5 * (lo + hi)
            if _fits(mid):
                lo = mid
            else:
                hi = mid
        out.append(y0 + which * lo)
    return (out[0], out[1])


@lru_cache(None)
def solid_idle():
    """가장 많이 헛도는 자리를 입체로 확인: (입체와 셈의 흔들리는 폭 차, 입체로 잰 폭의 가장 큰 값, 입체로 잰 헛도는 각)"""
    ks = list(range(0, 360, 45)) + [IDLE_MAX[0]]
    b = {k: (solid_band(k), y_band(k)) for k in ks}
    dif = max(abs(u - v) for p_ in b.values() for u, v in zip(*p_))
    k, sgn, _a = IDLE_MAX
    y0 = solid_band(k)[0 if state(k + sgn * 0.1)[4] > state(k)[4] else 1]
    a = 0.0
    while a < 120:                          # 블록을 그 자리에 둔 채 원판을 거꾸로 돌리며, 닿지 않고 놓일 수 있는 동안
        lo, hi = solid_band(k - sgn * (a + 1.0))
        if y0 < lo - 0.02 or y0 > hi + 0.02:
            break
        a += 1.0
    return dif, max(p_[0][1] - p_[0][0] for p_ in b.values()), a


# ═════════════════ 재는 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, c, ax_deg, th):
    return m.translate((-c[0], -c[1], -c[2])).rotate((0, 0, -ax_deg)).rotate((th, 0, 0)).rotate((0, 0, ax_deg)).translate(tuple(c))


# ═════════════════ 자세·숫자 ═════════════════
POSE = 146.0                       # 판화·모델 t = 1 의 핀 각
_IDLE = idle()
IDLE_MAX = max(_IDLE, key=lambda q: q[2])
IDLE_TYP = sorted(q[2] for q in _IDLE)[len(_IDLE) // 2]
BAND = max(y_band(k)[1] - y_band(k)[0] for k in range(0, 360, 5))
_V = [(state(k + 0.5)[4] - state(k - 0.5)[4]) for k in range(360)]     # 원판 1도(반시계)에 블록이 움직이는 거리
V_UP, V_DN = max(_V), -min(_V)
PLAY_MIN = max(y_band(k)[0] for k in range(360)) - min(y_band(k)[1] for k in range(360))   # 틈만큼 덜 움직일 때 왕복 거리


# ═════════════════ 검사 ═════════════════
def rows_motion():
    rows = []
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(원판 축 {O_H}, 벨 크랭크 축 {P_H}, 받침틀 붙잡기 {'·'.join(T_HS)})이고, 두 굴대와 안내틀은 받침틀 한 몸이라 서로 어긋나지 않음",
                      [K.name_of(*q) for q in [O, P] + TS] == [O_H, P_H, *T_HS], f"두 축 사이 가로 {abs(P[0] - O[0]):g}, 세로 {abs(P[1] - O[1]):g}, 곧은 거리 {D_OP:.2f} mm"))
    # 원본 비율(만든 입체를 잘라 잼)
    bz = K.D.man_slice(bell_local(), Z_S)
    hs = [q for g in _slices(bz) for q in g.interiors]
    hs = sorted(({"c": Polygon(q).centroid, "a": Polygon(q).area, "b": Polygon(q).bounds} for q in hs), key=lambda q: -q["a"])
    slot, eye = hs[0], hs[-1]
    da = disc_local()
    pin = K.D.man_slice(da, (COLT + H_D0) / 2 + 5).centroid
    e_, a_ = math.hypot(pin.x, pin.y), math.hypot(eye["c"].x, eye["c"].y)
    ang = 90.0 - abs(math.degrees(math.atan2(eye["c"].y, eye["c"].x)) + 90.0) - abs(math.degrees(math.atan2(slot["c"].y, slot["c"].x)))
    sm = (slot["b"][3] - slot["b"][1]) / 2
    r1, r2 = (e_ / D_OP, M_E / M_D), (a_ / D_OP, M_A / M_D)
    rows.append(K.row("원본과 같은 비율(만든 입체를 잘라 잼): 크랭크와 두 축 사이의 비, 짧은 팔과 두 축 사이의 비가 원본과 1퍼센트 안에서 같고 두 팔은 직각, 핀이 가는 데보다 홈이 양 끝으로 3 mm 넘게 김",
                      abs(r1[0] / r1[1] - 1) < 0.01 and abs(r2[0] / r2[1] - 1) < 0.01 and abs(ang - 90) < 0.05 and slot["b"][0] + sm < D_OP - E - 3 and slot["b"][2] - sm > D_OP + E + 3,
                      f"크랭크 {e_:.2f} mm(비 {r1[0]:.3f}, 원본 {r1[1]:.3f}), 짧은 팔 {a_:.2f} mm(비 {r2[0]:.3f}, 원본 {r2[1]:.3f}), 두 팔 사이 {ang:.2f}도, 핀이 받침점에서 {D_OP - E:.1f}~{D_OP + E:.1f} mm, 홈 {slot['b'][0] + sm:.1f}~{slot['b'][2] - sm:.1f} mm"))
    lv = [q[1] for q in cycle()]
    sg = [1 if v > 0 else -1 for v in _V]
    turns = sum(sg[i] != sg[i - 1] for i in range(360))
    rows.append(K.row("원판이 한 바퀴 돌면 벨 크랭크가 한 번 흔들리고 막대가 한 번 오르내림. 흔들리는 각이 원본(55.9도)과 1도 안에서 같고, 왕복 거리와 크랭크의 비가 원본과 5퍼센트 안에서 같음",
                      turns == 2 and abs(SWING - M_SWING) < 1.0 and abs(STROKE / E / (M_STROKE / M_E) - 1) < 0.05,
                      f"흔들리는 각 {SWING:.1f}도({min(lv):.1f}~{max(lv):.1f}도), 왕복 {STROKE:.1f} mm(크랭크의 {STROKE / E:.2f}배, 원본 {M_STROKE / M_E:.2f}배), 방향이 바뀌는 곳 {turns}번"))
    rows.append(K.row("빠르기가 고르지 않음(원본의 뜻): 핀이 받침점에 가까운 쪽을 지날 때 막대가 더 빨리 움직임",
                      V_DN > 1.5 * V_UP and UP_DEG > DN_DEG, f"반시계로 돌릴 때 원판이 {UP_DEG:g}도 도는 동안 올라가고 {DN_DEG:g}도 도는 동안 내려옴. 가장 빠를 때 원판 1도에 올라갈 때 {V_UP:.2f}, 내려올 때 {V_DN:.2f} mm"))
    # 입체와 대조: 틈을 다 쓴 자세에서 핀이 홈 벽에 닿고 겹치지 않음
    gap, ov, n = 0.0, 0.0, 0
    for k in range(0, 360, 15):
        d = disc_solid(k)
        for s in (-1.0, 1.0):
            b = bell_solid(state(k, s)[1])
            gap, ov, n = max(gap, float(d.min_gap(b, 3.0))), max(ov, _vol(d, b)), n + 1
    rl = max(abs(math.dist(q[3], (GX, q[4])) - L) for q in cycle())
    rows.append(K.row("셈을 실제 입체로 대조: 지레를 홈 틈만큼 돌린 자세에서 입체의 핀과 홈 벽이 딱 닿고(틈 0.03 mm 아래) 겹치지 않음. 막대 두 핀 사이 거리가 늘 막대 길이와 같음", gap < 0.03 and ov < 0.01 and rl < 1e-6,
                      f"{n}자세, 틈 가장 큼 {gap:.4f} mm, 겹침 {ov:.4f} 세제곱 mm, 막대 길이 차 {rl:.6f}"))
    sd, sb, sa = solid_idle()
    rows.append(K.row("헛도는 양의 셈을 실제 입체로 대조: 틈 끝까지 비킨 원판·벨 크랭크·막대·꼬치 입체를 서로 닿을 때까지 움직여 잰 막대의 흔들리는 자리가 셈과 0.06 mm 안에서 같고, 가장 많이 헛도는 각은 3도 안에서 같음", sd < 0.06 and abs(sa - IDLE_MAX[2]) <= 3.0,
                      f"입체로 잰 폭 {sb:.2f} mm, 셈과 차 {sd:.3f} mm, 헛도는 각 입체 {sa:.0f}도, 셈 {IDLE_MAX[2]:.0f}도"))
    rows.append(K.row(f"여러 자리 틈이 만드는 헛도는 양을 재서 글에 넣음: 두 굴대 틈(한쪽 0.15), 핀과 홈(한쪽 {S_GAP:g}), 막대 양 끝(한쪽 0.2)을 모두 가장 나쁘게 합치고, 돌리다가 5도마다 거꾸로 돌려 막대가 다시 움직이기까지 헛도는 각",
                      BAND < 3.5 and PLAY_MIN > 0.85 * STROKE and all(q[2] < 119 for q in _IDLE) and f"{IDLE_MAX[2]:.0f}도" in "".join(GUIDE["simplify"]) and f"{IDLE_TYP:.0f}도" in "".join(GUIDE["simplify"]),
                      f"손잡이를 멈췄을 때 막대가 흔들리는 폭 가장 커서 {BAND:.1f} mm, 헛도는 각 보통 {IDLE_TYP:.0f}도, 가장 큰 곳 {IDLE_MAX[2]:.0f}도(핀 {IDLE_MAX[0]}도, 막대가 가장 느린 맨 위 근처), 틈만큼 덜 움직여도 왕복 {PLAY_MIN:.1f} mm"))
    return rows


def rows_force():
    rows = []
    lk = lock_scan()
    lm = min(v[0] for v in lk.values())
    rows.append(K.row("안 잠김: 두 방향으로 한 바퀴, 핀과 홈, 벨 크랭크 굴대, 막대 양 끝 핀, 블록과 안내틀(위아래 끝의 뒤 턱·옆 벽·앞 비스듬한 턱 12곳, 막대가 블록보다 앞에서 미는 비틀림까지), 원판 굴대의 마찰을 모두 같은 값으로 놓고 힘과 돌림힘의 균형을 풂. 잠기기 시작하는 마찰 계수가 0.847 이상",
                      lm >= 0.847, ", ".join(f"{k} {v[0]:.2f}(핀 {v[1] % 360:.0f}도)" for k, v in lk.items())))
    st = stress_table()
    it = {k: v for k, v in st.items() if k[0] != "_"}
    rows.append(K.row("손 10 뉴턴으로 블록을 꽉 잡은 채 어느 방향으로 돌려도 힘이 지나가는 길이 모두 버팀(한 바퀴 1도마다, 막대나 지레가 멈추는 자리 둘레는 0.1도마다, 마찰 0.2·0.3·0.5): 층을 가로지르는 굴대·핀·안내틀 벽 9.09, 층과 나란히 굽는 팔·판 13.6, 꼬치 31.8 아래(모두 1 제곱밀리미터당 뉴턴)",
                      all(v[0] < v[1] for v in it.values()), f"핀이 홈 벽을 미는 힘 가장 커서 {st['_N'][0]:.0f} 뉴턴(막대가 거의 멈춘 자리). " + ", ".join(f"{k} {v[0]:.1f}" for k, v in it.items())))
    pk = peg_worst()
    rows.append(K.row("받침틀이 뒤판에서 들뜨지 않음: 받침틀 둘레 어느 변을 축으로 들리려 해도 꼬치 하나를 뽑는 힘이 13.6 뉴턴 아래(손잡이 12자리, 홈 난 팔 끝, 블록 위아래 끝에 손 10 뉴턴을 10 방향으로, 블록을 잡고 돌릴 때)",
                      max(pk.values()) < PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f}" for k, v in pk.items()) + f" 뉴턴. 받침틀을 잡는 꼬치 {len(PEGS)}개"))
    return rows


FIXED_PAIR = {("원판", "손잡이 꼬치"), ("벨 크랭크", "위 핀 꼬치"), ("위 핀 꼬치", "위 핀 고리"), ("블록", "아래 핀 꼬치"), ("아래 핀 꼬치", "아래 핀 고리")}


def rows_solid():
    rows = []
    st = statics()
    sn = list(st)
    rec = dict(w=0.0, h="", n=0)

    def scan(mv, tag, skip=(), near=None):
        nm = list(mv)
        for i, a in enumerate(nm):
            for b_, m in [(b, mv[b]) for b in nm[i + 1:]] + [(b, st[b]) for b in sn]:
                if (a, b_) in skip or (b_, a) in skip:
                    continue
                v = _vol(mv[a], m)
                rec["n"] += 1
                if v > rec["w"]:
                    rec["w"], rec["h"] = v, f"{_wa(a)} {b_}({tag})"
    for k in range(0, 360, 10):
        scan(movers(float(k)), f"핀 {k}도")
    for i, a in enumerate(sn):
        for b in sn[i + 1:]:
            if {a, b} == {"뒤판", "바닥판"} or (a.endswith("꼬치") and b == "뒤판"):
                continue
            v = _vol(st[a], st[b])
            rec["n"] += 1
            if v > rec["w"]:
                rec["w"], rec["h"] = v, f"{_wa(a)} {b}"
    rows.append(K.row("부품끼리 겹침 0(쌍마다 따로, 한 바퀴 36자세)", rec["w"] < 0.01, f"{rec['n']}쌍, 가장 큰 겹침 {rec['w']:.4f} 세제곱 mm {rec['h']}"))
    # 놀음
    rec.update(w=0.0, h="", n=0)
    rng = np.random.default_rng(156)
    n_play = 64
    for i in range(n_play):                # 틈마다 끝까지 간 자리를 서로 따로 뒤섞음(굴대는 아무 방향, 홈·막대·블록 옆·앞뒤는 두 끝)
        a1, a2 = rng.uniform(0, 2 * math.pi, 2)
        g = rng.choice([-1.0, 1.0], 6)
        c = 0.98 * C_J
        for k in range(15 * (i % 3), 360, 45):
            mv = movers(float(k), s=0.97 * g[0], do=(c * math.cos(a1), c * math.sin(a1)), dp=(c * math.cos(a2), c * math.sin(a2)), e=0.97 * C_R * g[1], dx=0.97 * G_SIDE * g[2], dd=(0.29 * g[3], 0.29 * g[4], 0.0, 0.2 * g[5]))
            scan(mv, f"놀음 {i}, 핀 {k}도", skip=FIXED_PAIR)
    rows.append(K.row(f"놀음이 있어도 안 걸림(입체): 원판·벨 크랭크가 굴대에서, 핀이 홈에서, 블록이 안내틀에서, 막대가 양 끝 핀에서 저마다 틈 끝까지 어긋나고 앞뒤로 0.29 mm(블록 0.2) 밀린 {n_play}짝을 한 바퀴 8자세씩. 어긋난 자리마다 막대 길이에 맞게 자세를 다시 풂", rec["w"] < 0.01, f"{rec['n']}쌍, 가장 큰 겹침 {rec['w']:.4f} 세제곱 mm {rec['h']}"))
    # 기울기
    rec.update(w=0.0, h="", n=0)
    td, tp = math.degrees(CLR / (OJ_TIP - DB)), math.degrees(CLR / (PJ_TIP - LHB))
    td = min(td, math.degrees(2 * RG / (R_CAP + HUB_O)))
    tb = math.degrees((0.3 + G_SLOPE * math.sqrt(2.0)) / (BUP + BDN))
    te = math.degrees((K.TURN_D - K.SKEWER_D) / RT)
    for k in range(0, 360, 30):
        cc, lev, sl, ey, y = state(float(k))
        base = movers(float(k))
        for ax in (0.0, 45.0, 90.0, 135.0):
            for s_ in (1, -1):
                f = s_ * 0.98
                co, cp = (*O, (DB + OJ_TIP) / 2), (*P, (LHB + PJ_TIP) / 2)
                a_tilt = {"원판": _tilt(base["원판"], co, ax, f * td), "손잡이 꼬치": _tilt(base["손잡이 꼬치"], co, ax, f * td)}
                scan(a_tilt, f"원판 기울기, 핀 {k}도", skip=FIXED_PAIR)
                b_tilt = {nm: _tilt(base[nm], cp, ax, f * tp) for nm in ("벨 크랭크", "위 핀 꼬치", "위 핀 고리")}
                scan(b_tilt, f"벨 크랭크 기울기, 핀 {k}도", skip=FIXED_PAIR)
                for a_, m_ in list(b_tilt.items()) + list(a_tilt.items()):          # 기운 벨 크랭크·원판과 다른 움직이는 부품(지금 닿아 미는 핀과 홈, 위 핀과 막대 구멍은 뺌)
                    for b_ in ("블록", "아래 핀 꼬치", "아래 핀 고리") + (("원판",) if a_ in ("위 핀 꼬치", "위 핀 고리") else ("매단 막대",) if a_ == "원판" else ()):
                        v = _vol(m_, base[b_])
                        rec["n"] += 1
                        if v > rec["w"]:
                            rec["w"], rec["h"] = v, f"기운 {_wa(a_)} {b_}(핀 {k}도)"
        for s_ in (1, -1):
            m = _tilt(base["블록"], (GX, y + (BUP - BDN) / 2, (BK0 + BKS) / 2), 0.0, s_ * 0.9 * tb / 2)
            for b_ in ("벨 크랭크", "위 핀 꼬치"):
                v = _vol(m, base[b_])
                rec["n"] += 1
                if v > rec["w"]:
                    rec["w"], rec["h"] = v, f"기운 블록과 {b_}(핀 {k}도)"
    z_o = LB - (SK_LEN["O"] - SK_BACK) - RG - math.radians(tp) * (D_OP + R_SK)
    z_c = LB - COLT - 2 * RG - math.radians(tp) * (D_OP + E + R_COL) - math.radians(td) * R_COL
    rows.append(K.row("굴대 구멍 틈만큼 기울어도 이웃에 안 닿음(입체를 네 방향 양쪽으로 기울여 잼). 벨 크랭크가 뒤로 밀리고 기울어도 그 뒤를 지나는 원판 축 꼬치 끝과 핀 밑동에 0.2 mm 넘게 떨어짐", rec["w"] < 0.01 and z_o > 0.2 and z_c > 0.2,
                      f"{rec['n']}쌍, 가장 큰 겹침 {rec['w']:.4f} 세제곱 mm {rec['h']}. 기울기 원판 {td:.2f}도(구멍 길이 {OJ_TIP - DB:.1f}), 벨 크랭크 {tp:.2f}도({PJ_TIP - LHB:.1f}), 블록 {tb:.2f}도. 남는 틈 꼬치 끝 {z_o:.2f}, 핀 밑동 {z_c:.2f} mm"))
    # 안내틀
    b2 = block_sec()
    rl = rail_sec()
    tr = b2.buffer(0).distance(rl)
    side = min(G_SIDE, rl.distance(b2))
    lift = 0.0
    while affinity.translate(b2, 0, lift).intersection(rl).area < 1e-6 and lift < 5:
        lift += 0.02
    eng = [min(RAIL_Y1, q[4] + BUP) - max(RAIL_Y0, q[4] - BDN) for q in cycle()]
    rod_g = min(float(rod_solid(q[3], rod_ang(q[3], q[4])).min_gap(base_solid(), 10.0)) for q in cycle()[::10])
    rows.append(K.row("블록은 안내틀 앞 턱에 걸려 앞으로 안 빠지고(단면을 앞으로 밀어 봄), 왕복하는 내내 안내틀 속에 30 mm 넘게 들어 있고, 막대는 두 벽 사이에서 1 mm 넘게 떨어져 흔들림",
                      0.1 < lift < 0.8 and tr > 0.15 and min(eng) > 30 and rod_g > 1.0, f"앞으로 {lift:.2f} mm 가면 턱에 걸림, 옆 틈 {side:.2f}, 물린 길이 {min(eng):.1f}~{max(eng):.1f} mm, 막대와 벽 사이 {rod_g:.2f} mm"))
    fr = {k: SK_LEN[k] - SK_BACK for k in ("O", "P")}
    fr.update(E=BOSS + SK_LEN["E"], B=B_SK0 + SK_LEN["B"])
    out_ = {"O": fr["O"] - CAP0 - CAP_T, "P": fr["P"] - D_RING["P"] - RING_T, "E": fr["E"] - D_RING["E"] - RING_T, "B": fr["B"] - D_RING["B"] - RING_T}
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침틀, 원판, 벨 크랭크, 매단 막대(원본과 같은 차례). 핀은 벨 크랭크를 꿰고 앞으로 나오며, 꼬치는 고리 앞으로 3.5 mm 넘게 나오고 뒤판 앞 60 mm 안",
                      DF < LB and COLT < LB and STF > LF and RB > LF and min(out_.values()) >= 3.5 and max(max(fr.values()), H_TIP) <= 60.0 and K.RING_OD / 2 - LIP_HOLE / 2 >= 1.5 and R_CAP - BO / 2 >= 2.0 and K.RING_OD / 2 - K.TURN_D / 2 >= 1.5,
                      f"받침틀 0~{PT:g}, 원판 {DB:.1f}~{DF:.1f}(허브 ~{DH:.1f}), 넓은 고리 {CAP0:.1f}~{CAP0 + CAP_T:.1f}, 벨 크랭크 {LB:.1f}~{LF:.1f}, 핀 끝 {STF:.1f}, 매단 막대 {RB:.1f}~{RF:.1f}, 안내틀 앞 {RAIL_T:g}. 꼬치 앞끝 "
                      + ", ".join(f"{k_} {fr[v]:.1f}" for k_, v in (("원판 축", "O"), ("벨 크랭크 축", "P"), ("위 핀", "E"), ("아래 핀", "B"))) + f", 손잡이 {H_TIP:.1f}. 고리 앞으로 나온 길이 {min(out_.values()):.1f}~{max(out_.values()):.1f}"))
    return rows


def rows_hand():
    rows = []
    st = statics()
    best, who, low = 1e9, "", 1e9
    for k in range(0, 360, 10):
        x, y = _pt(O, E, k)
        fz = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((x, y, H_TIP - FINGER_LEN))
        low = min(low, y - FINGER_D / 2 - K.BASE_TOP)
        mv = movers(float(k))
        for nm, m in [(a, b) for a, b in mv.items() if a != "손잡이 꼬치"] + list(st.items()):
            d = float(fz.min_gap(m, 40.0))
            if d < best:
                best, who = d, f"{nm} {k}도"
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 꼬치 끝은 뒤판 앞 60 mm 안, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 도는 내내 원판·벨 크랭크·막대·블록·받침틀·꼬치·고리·뒤판·바닥판에서 13.2 mm 이상",
                      E >= 18 and STF - H_D0 >= 8 and H_TIP <= 60 and best >= FINGER_GAP and low >= FINGER_GAP,
                      f"축에서 {E:g} mm, {STF - H_D0:.1f} mm 물림, 꼬치 끝 {H_TIP:.1f}, 가장 가까운 것 {who} {best:.2f} mm, 바닥판 위 {low:.1f} mm"))
    pn = pinch()
    cl = [r for r in pn if r["kind"] == "닫힘"]
    lim = 140.0 / 4 / 1.1
    wr = max(cl, key=lambda r: r["f12"])
    sw = slot_plan().buffer(-FINGER_D / 2)
    rows.append(K.row("손가락 끼임(지름 16 mm 손가락, 손 10 뉴턴, 두 방향, 2도마다): 손가락이 들어갈 만큼 벌어졌다 닫히는 틈마다, 손가락이 4분의 1 눌린 자리(틈 12 mm)에서 누르는 힘이 31.8 뉴턴(아파지기 시작하는 힘 140 의 4분의 1 을 1.1 로 나눔) 아래. 홈에는 손가락이 안 들어감",
                      wr["f12"] < lim and sw.is_empty, f"본 짝 {len(pn)}, 닫히는 틈 {len(cl)}곳, 가장 센 곳 {wr['a']}·{wr['b']} {wr['f12']:.1f} 뉴턴. " + ", ".join(f"{r['a']}·{r['b']} {r['f12']:.0f}" for r in sorted(cl, key=lambda r: -r["f12"])[:6]) + f". 홈 폭 {2 * S_HALF:.1f} mm"))
    # 조립 길
    mv = movers(POSE)
    placed, q = {"뒤판": st["뒤판"], "바닥판": st["바닥판"]}, {}
    zs = (60.0, 50.0, 40.0, 30.0, 20.0, 12.0, 8.0, 5.0, 3.0, 1.5, 0.5, 0.0)
    seq = [("받침틀", st["받침틀"], "z")] + [(f"{h} 꼬치", st[f"{h} 꼬치"], "z") for h in (O_H, P_H, *T_HS)] + [("원판", mv["원판"], "z"), ("넓은 고리", st["넓은 고리"], "z"),
           ("블록", mv["블록"] + mv["아래 핀 꼬치"], "y"), ("벨 크랭크", mv["벨 크랭크"] + mv["위 핀 꼬치"], "z"), (f"{P_H} 고리", st[f"{P_H} 고리"], "z"), ("매단 막대", mv["매단 막대"], "z"), ("위 핀 고리", mv["위 핀 고리"], "z"),
           ("아래 핀 고리", mv["아래 핀 고리"], "z"), ("손잡이 꼬치", mv["손잡이 꼬치"], "z")]
    for nm, m, way in seq:
        path = [(0, 0, z) for z in zs] if way == "z" else [(0, y_, 0) for y_ in np.arange(0.0, 90.0, 3.0)] + [(0, 90.0, z) for z in (10.0, 20.0, 40.0)]
        q[nm] = max(_vol(m.translate(t), o) for t in path for k_, o in placed.items() if not (nm.endswith("꼬치") and k_ == "뒤판"))
        placed[nm] = m
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 눕히고): 받침틀과 꼬치, 원판과 넓은 고리는 앞에서 곧게, 블록은 안내틀 위쪽 열린 끝에서 아래로 밀어 넣고, 벨 크랭크·막대·고리·손잡이는 앞에서 곧게", max(q.values()) < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {max(q.values()):.4f} 세제곱 mm({max(q, key=q.get)})"))
    return rows


def rows_print():
    rows = []
    plans = {"받침틀": base_plan(), "원판": disc_plan().difference(circ(BO / 2)), "벨 크랭크": bell_plan().difference(unary_union([slot_plan(), K.fit_hole(0, -A), circ(BP / 2)])), "매단 막대": rod_plan(), "블록 단면": block_sec(), "안내틀 단면": rail_sec(), "넓은 고리": cap_plan()}
    for nm, m, hs in (("받침틀", base_solid(), (8.0, 15.0, 21.0, 28.0, 32.0)), ("원판", disc_local(), (14.0, 18.0, 24.0, 29.0)), ("벨 크랭크", bell_local(), (12.0, 20.0, 26.0, 28.5)), ("블록", block_local(), (24.0, 28.0, 31.0))):
        plans.update({f"{nm} {h:g} 높이": K.D.man_slice(m, h) for h in hs})      # 뽑을 입체를 여러 높이에서 자른 면
    thin = {k: K.D.thin_area(v, 2.0) for k, v in plans.items()}

    def slim(v):                            # 얇은 곳이 생기기 시작하는 두께(구멍이 없는 단면도 잼)
        lo, hi = 0.0, 8.0
        for _ in range(10):
            t = (lo + hi) / 2
            lo, hi = (t, hi) if K.D.thin_area(v, t) < 0.5 else (lo, t)
        return lo
    mw = {k: min([slim(v)] + ([K.min_wall(v)] if any(q.interiors for q in _slices(v)) else [])) for k, v in plans.items()}
    wl = {"받침틀 판": PT, "원판 굴대 벽": (JO - K.FIT_D) / 2, "벨 크랭크 굴대 벽": (JP - K.FIT_D) / 2, "원판 두께": DT, "원판 허브 벽": HUB_O - BO / 2, "크랭크 핀 벽": R_PIN - K.FIT_D / 2, "벨 크랭크 두께": LT, "벨 크랭크 통 벽": HUB_R - BP / 2, "앞 막음": LIP,
          "홈 끝과 통 사이": S_LO - S_HALF - HUB_R, "눈 벽": R_EYE - K.FIT_D / 2, "막대 두께": RT, "손잡이 구멍 바닥": H_D0 - DB, "꼬치 자리 벽": 5.5 - K.FIT_D / 2, "넓은 고리 두께": CAP_T}
    rows.append(K.row("살 두께 2 mm 이상", min(wl.values()) >= 2.0 and max(thin.values()) < 0.5 and min(mw.values()) >= 2.0,
                      ", ".join(f"{k} {v:.2f}" for k, v in wl.items()) + f" mm. 평면·단면 {len(mw)}곳에서 가장 얇은 살 " + ", ".join(f"{k} {v:.1f}" for k, v in sorted(mw.items(), key=lambda q: q[1])[:5])))
    ok, tx = True, []
    for p_ in PARTS:
        m = p_["make"]()
        bb = m.bounding_box()
        w = _watertight(m)
        sz = max(bb[3] - bb[0], bb[4] - bb[1])
        ok = ok and w and sz <= K.BED - 6 and abs(bb[2]) < 1e-6
        tx.append(f"{p_['label'].split('(')[0]} {'예' if w else '아니오'}({sz:.0f} mm)")
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", ok, ", ".join(tx)))
    br = {p_["label"].split("(")[0]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분의 폭이 2 mm 아래(입체를 0.4 mm 마다 잘라 잼. 공중에 걸친 다리 없음)", all(v[0] < 2.0 for v in br.values()),
                      ", ".join(f"{k} {v[0]:.1f}" for k, v in br.items()) + " mm"))
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴", all(k % 5 == 0 and k >= 15 for k in tot) and all(f"{k} mm {v}개" in GUIDE["steps"][0] for k, v in tot.items()),
                      ", ".join(f"{k} mm {v}개" for k, v in sorted(tot.items())) + f", 얇은 고리 {RINGS[2]}개"))
    return rows


def check():
    rows = rows_motion() + rows_force() + rows_solid() + rows_hand() + rows_print()
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·지름 기호·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
_TOT = {}
for _s in SKEWERS:
    _TOT[_s["len"]] = _TOT.get(_s["len"], 0) + _s["count"]
CUT = "꼬치를 " + ", ".join(f"{k} mm {v}개" for k, v in sorted(_TOT.items(), reverse=True)) + "로 잘라요."
LOCK_MIN = min(v[0] for v in lock_scan().values())
GUIDE = dict(
    principle="원판 앞에 솟은 크랭크 핀(축에서 벗어난 곳에 선 기둥)이 벨 크랭크(한 점에서 도는, ㄱ자처럼 꺾인 지레)의 긴 홈에 끼워져 있어요. 원판이 돌면 핀이 홈을 따라 미끄러지면서 홈 난 팔을 좌우로 흔들어요. "
              "그러면 한 몸인 짧은 팔도 흔들려서, 끝에 매단 막대와 그 아래 블록이 안내틀을 따라 위아래로 곧게 오가요. "
              "핀이 받침점(지레가 도는 점)에 가까울 때는 지레가 빨리, 멀 때는 천천히 흔들려요. 그래서 원판을 고르게 돌려도 막대는 올라갈 때와 내려갈 때 빠르기가 달라요.",
    steps=[
        CUT + " 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침틀의 평평한 뒷면을 뒤판에 대고, 가는 굴대(부품이 끼워져 도는 기둥)를 {O_H}, 굵은 굴대를 {P_H} 구멍에 맞춰요. {SK_LEN['O']} mm 꼬치를 {O_H}, {SK_LEN['P']} mm 꼬치를 {P_H}, {SK_LEN['T']} mm 꼬치 셋을 {'·'.join(T_HS)} 에 꼭 끼워요.",
        f"원판을 크랭크 핀이 앞으로 오게 들고 {O_H} 굴대에 끼워요. 넓은 고리를 꼬치에 끼워 원판 앞에 종이 두세 장 틈을 두고 멈춰요. 원판이 가볍게 돌아야 해요.",
        f"{SK_LEN['B']} mm 꼬치를 블록 구멍에 앞에서 꽂아 뒷면과 나란하게 맞춰요. 블록을 넓은 면이 뒤로, 꼬치가 있는 쪽이 위로 가게 들고 안내틀의 위쪽 열린 끝에서 아래로 밀어 넣어요. 위아래로 가볍게 미끄러져야 해요.",
        f"{SK_LEN['E']} mm 꼬치를 벨 크랭크의 짧은 팔 끝 구멍에 앞에서 꽂아 뒤쪽 끝과 나란하게 맞춰요. 벨 크랭크를 긴 통이 뒤로 가게 들고, 홈에 크랭크 핀을 넣으면서 통을 {P_H} 굴대에 끼워요. 얇은 고리 하나를 {P_H} 꼬치에 끼워 종이 두세 장 틈을 두고 멈춰요.",
        "매단 막대의 두 구멍을 벨 크랭크 꼬치와 블록 꼬치에 걸어요. 블록을 위아래로 조금 움직이면 구멍이 맞아요. 얇은 고리 둘을 하나씩 끼워 종이 두세 장 틈을 두고 멈춰요.",
        f"{H_LEN} mm 꼬치를 크랭크 핀 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 세우고 손잡이를 천천히 돌려요. 막대가 오르내리는 빠르기가 위로 갈 때와 아래로 갈 때 어떻게 다른지 봐요. 어느 쪽으로 돌려도 돼요.",
    ],
    ask=["손잡이를 고르게 돌리는데 막대는 왜 한쪽으로 갈 때 더 빠를까요? 그때 핀은 홈의 어느 쪽에 있나요?",
         "손잡이를 거꾸로 돌리면 빨리 가는 쪽이 위로 갈 때일까요, 아래로 갈 때일까요? 먼저 짐작하고 돌려 봐요."],
    simplify=[
        f"크기는 3D 모델의 약 1.3배예요. 크랭크 핀에 꽂는 손잡이가 축에서 {E:g} mm 는 떨어져야 돌리기 쉽거든요. 두 축은 구멍 자리에 맞추려고 가로 {abs(P[0] - O[0]):g} mm, 세로 {abs(P[1] - O[1]):g} mm 떨어뜨렸어요. 그래서 지레가 흔들리는 각은 {SWING:.0f}도(모델 {M_SWING:.0f}도), 막대가 오가는 거리는 {STROKE:.0f} mm 예요.",
        f"책 그림에는 원판을 돌리는 손잡이가 없어요. 여기서는 크랭크 핀을 앞으로 조금 늘이고 구멍을 내어 꼬치를 꽂았어요. 핀은 모델의 비율보다 굵어요. 세워서 뽑는 기둥은 옆으로 미는 힘에 약해서예요. 홈 난 팔도 그만큼 넓고, 원판도 굵은 핀 밑동을 받치려고 모델의 비율보다 조금 커요.",
        "책 그림에는 막대가 아래로 계속 이어지고 안내 장치는 그려져 있지 않아요. 3D 모델처럼 막대 아래에 블록을 달고 안내틀 속에서 오르내리게 했어요.",
        f"매단 막대는 모델 비율({M_ROD / M_D * D_OP:.0f} mm)보다 긴 {L:g} mm 예요. 길수록 막대가 덜 기울어 블록을 옆으로 덜 밀어요. 블록도 길게 하고 안내틀 홈을 막대 바로 뒤까지 앞으로 올렸어요. 그래서 마찰 계수(얼마나 안 미끄러지는지 나타내는 수)가 {math.floor(LOCK_MIN * 100) / 100:.2f} 가 될 때까지 끼지 않아요.",
        f"부드럽게 돌도록 구멍과 홈에 작은 틈을 두었어요. 그래서 손잡이를 멈춰도 막대가 위아래로 {BAND:.0f} mm 까지 흔들릴 수 있어요. 돌리던 쪽을 바꾸면 막대가 다시 움직이기까지 손잡이가 보통 {IDLE_TYP:.0f}도쯤 헛돌아요. 막대가 맨 위에 거의 다 왔을 때는 원래 막대가 아주 천천히 움직이는 곳이라 {IDLE_MAX[2]:.0f}도까지 헛돌 수 있어요. 고장이 아니에요.",
        "막대를 아래로 내리는 것도 벨 크랭크가 밀어서 해요. 책과 모델처럼 무게나 고무줄에 기대지 않아요.",
    ],
    note="여섯 부품 모두 받침(서포트) 없이 뽑혀요. 벨 크랭크만 평평한 앞면(가운데 구멍이 작은 쪽)을 바닥에 놓고, 나머지는 평평한 뒷면을 바닥에 놓아요. 채움(속을 채우는 비율)은 20퍼센트 이상, 벽 3겹으로 해요. "
         "원판과 벨 크랭크는 굴대에서, 블록은 안내틀에서 가볍게 움직여야 해요. 빡빡하면 굴대 겉과 블록 옆면을 사포로 살짝 다듬어요. 크랭크 핀 둘레와 홈 안쪽도 매끈하게 하면 더 부드러워요. "
         "막대나 블록을 손으로 붙잡은 채 손잡이를 억지로 돌리지는 말아요.",
)


# ═════════════════ 그림 ═════════════════
C_BASE, C_DISC, C_BELL, C_ROD, C_BLK = ("#d3f0da", "#15803d"), ("#cfe5ff", "#1d4ed8"), ("#fde68a", "#a16207"), ("#fecaca", "#b91c1c"), ("#fed7aa", "#c2410c")
C_SK, C_RING, C_CAP = ("#d9b47a", "#6b4f2a"), ("#dbe3ec", "#64748b"), ("#e9d5ff", "#7e22ce")


def ring2d(x, y):
    return circ(K.RING_OD / 2, x, y).difference(circ(K.RING_D / 2, x, y))


def _rail2d():
    x1, x2, y0, y1 = NW + G_SIDE, RO_, RAIL_Y0, RAIL_Y1
    return [box(GX - x2, y0, GX - x1, y1), box(GX + x1, y0, GX + x2, y1)]


def _disc2d(phi):
    return affinity.translate(disc_plan().difference(circ(K.FIT_D / 2)), *O)


def _pin2d(phi, r=R_PIN):
    c = _pt(O, E, phi)
    return circ(r, *c).difference(K.fit_hole(*c)) if r == R_PIN else circ(r, *c)


def _bell2d(lev, holes=True):
    g = bell_plan().difference(slot_plan())
    if holes:
        g = g.difference(circ(LIP_HOLE / 2))
    return affinity.translate(affinity.rotate(g, lev, origin=(0, 0)), *P)


def _rod2d(ey, y):
    return affinity.translate(affinity.rotate(rod_plan(), rod_ang(ey, y), origin=(0, 0)), *ey)


def _blk2d(y):
    return box(GX - BW, y - BDN, GX + BW, y + BUP)


def draw_motion(f, x0, y0, w, h, angs, ys, vs, marks):
    """막대 높이와 빠르기 그래프(glm 이 짠 함수)"""
    def X(a): return x0 + a / 360.0 * w
    def YY(v): return y0 + (1.0 - v / 40.0) * h
    def YV(v): return y0 + (1.0 - (v + 0.8) / 1.6) * h
    for a0, a1, label, color in marks:
        f.raw(f'<rect x="{X(a0):.1f}" y="{y0:.1f}" width="{X(a1) - X(a0):.1f}" height="{h:.1f}" fill="{color}" fill-opacity="0.15"/>')
        f.text((X(a0) + X(a1)) / 2.0, y0 + 14, label, "s", "middle", px=True)
    for a in range(0, 361, 60):
        f.raw(f'<line x1="{X(a):.1f}" y1="{y0:.1f}" x2="{X(a):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(X(a), y0 + h + 16, str(a), "s", "middle", px=True)
    f.raw(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" fill="none" stroke="#94a3b8" stroke-width="1.2"/>')
    for t in range(0, 41, 10):
        f.text(x0 - 6, YY(t) + 4, str(t), "s", "end", px=True)
    for i in range(-4, 5, 2):
        f.text(x0 + w + 6, YV(i * 0.2) + 4, f"{i * 0.2:.1f}", "s", "start", px=True)
    f.raw(f'<line x1="{x0:.1f}" y1="{YV(0.0):.1f}" x2="{x0 + w:.1f}" y2="{YV(0.0):.1f}" stroke="#9ca3af" stroke-width="0.8"/>')
    for q, Y, c, sw in ((ys, YY, "#c2410c", 'stroke-width="2.4"'), (vs, YV, "#0369a1", 'stroke-width="1.8" stroke-dasharray="5 3"')):
        f.raw(f'<polyline points="{" ".join(f"{X(a):.1f},{Y(v):.1f}" for a, v in zip(angs, q))}" fill="none" stroke="{c}" {sw}/>')
    f.raw(f'<line x1="{x0:.1f}" y1="{y0 - 12:.1f}" x2="{x0 + 30:.1f}" y2="{y0 - 12:.1f}" stroke="#c2410c" stroke-width="2.4"/>')
    f.text(x0 + 36, y0 - 8, "막대 높이(mm, 왼쪽 눈금)", "s", "start", px=True)
    f.raw(f'<line x1="{x0 + 260:.1f}" y1="{y0 - 12:.1f}" x2="{x0 + 290:.1f}" y2="{y0 - 12:.1f}" stroke="#0369a1" stroke-width="1.8" stroke-dasharray="5 3"/>')
    f.text(x0 + 296, y0 - 8, "막대 빠르기(원판 1도에 몇 mm, 오른쪽 눈금, 0보다 위면 올라가는 중)", "s", "start", px=True)
    f.text(x0 + w / 2.0, y0 + h + 34, "원판이 시계 반대 방향으로 돈 각(도, 위 그림 자세가 0)", "s", "middle", px=True)


def _front(f, phi):
    c, lev, sl, ey, y = state(phi)
    f.path(base_plan(), C_BASE[0], C_BASE[1], 1.0, 0.95)
    for c_ in TS:
        f.path(circ(5.5, *c_).difference(K.fit_hole(*c_)), "#bbf7d0", C_BASE[1], 0.8)
    f.path(_disc2d(phi), C_DISC[0], C_DISC[1], 1.1, 0.95)
    f.path(affinity.translate(cap_plan(), *O), C_CAP[0], C_CAP[1], 0.9)
    f.path(_blk2d(y), C_BLK[0], C_BLK[1], 1.1)
    for r_ in _rail2d():
        f.path(r_, "#a7f3d0", C_BASE[1], 1.1, 0.9)
    f.path(_bell2d(lev), C_BELL[0], C_BELL[1], 1.3, 0.93)
    f.path(_pin2d(phi), "#60a5fa", C_DISC[1], 1.2)
    f.path(_rod2d(ey, y), C_ROD[0], C_ROD[1], 1.2, 0.97)
    for q in (P, ey, (GX, y)):
        f.path(ring2d(*q), C_RING[0], C_RING[1], 0.9)
        f.path(circ(R_SK, *q), C_SK[0], C_SK[1], 0.9)
    f.path(circ(R_SK, *c), "#c8a165", "#6b4f2a", 1.0)
    return c, lev, sl, ey, y


def draw():
    f = K.Fig(1000, 1000)
    sc = 3.6
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    top = 64 + 188.0 * sc
    f.at(440, top, sc)
    f.board(cols=("B", "S"), rows=(1, 15))
    for k in (PH_LO, PH_HI):
        q = state(k)
        f.path(_bell2d(q[1], False), "none", "#a16207", 0.8, 0.8, "4 3")
    c, lev, sl, ey, y = _front(f, POSE)
    for h, dy in ((O_H, -11.0), (P_H, -9.5)) + tuple((h, 7.5) for h in T_HS):
        f.skewer_end(*K.hole(h), name=h, dy=dy)
    f.arc_arrow(*O, 32.0, 190, 262)
    f.text(-66.0, 104.0, "어느 쪽으로 돌려도 돼요", "s")
    f.label(c[0], c[1], -72, 160, "크랭크 핀과 손잡이", "middle")
    f.label(O[0] + 20, O[1] + 14, 34, 164, "원판", "start")
    hd = _pt(P, S_HI - 2, lev)
    f.label(hd[0] - 6, hd[1] - 4, -84, 144, "홈 난 팔", "middle")
    sa = _pt(P, A * 0.55, lev - 90)
    f.label(sa[0], sa[1] + 2, 48, 146, "짧은 팔(홈 난 팔과 한 몸)", "start")
    f.label((ey[0] + GX) / 2 + 2, (ey[1] + y) / 2, 78, 100, "매단 막대", "start")
    f.label(GX + 6, y - 18, 86, 61, "미끄럼 블록", "middle")
    f.label(GX + NW + 6, RAIL_Y0 + 22, 86, 48, "세로 안내틀", "middle")
    f.label(P[0] - 9, P[1] - 6, -50, 74, "받침점(지레가 도는 점)", "middle")
    f.label(TS[0][0] - 6, 62, -46, 50, "받침틀", "middle")
    f.line(64.5, Y_LO, 64.5, Y_HI, "dim", True, True)
    f.text(68.0, (Y_LO + Y_HI) / 2 + 2, f"{STROKE:.0f} mm 오르내림", "s", "start")
    # 옆에서 본 앞뒤 쌓기: 핀·받침점을 지나는 단면(홈 난 팔을 따라 자름)
    x2 = 800
    f.text(760, 60, "안내틀을 가로로 자른 모습", "t", "start", px=True)
    f.text(760, 78, "(위에서 봄, 아래가 앞)", "s", "start", px=True)
    s2 = 3.6
    f.at(870, 100 + 6 * s2, s2)
    fl = lambda g: affinity.scale(affinity.translate(g, 0, 0), 1, -1, origin=(0, 0))   # noqa: E731
    f.path(fl(box(-30, -K.BOARD_T, 30, 0)), "#e8d3b0", "#9a7b4f", 0.9)
    f.path(fl(unary_union([rail_sec(), box(-RO_, 0, -9, PT), box(9, 0, RO_, PT)])), C_BASE[0], C_BASE[1], 1.0)
    f.path(fl(block_sec()), C_BLK[0], C_BLK[1], 1.0)
    f.path(fl(box(-R_EYE, RB, R_EYE, RF)), C_ROD[0], C_ROD[1], 1.0)
    f.path(fl(box(-5, D_RING["B"], 5, D_RING["B"] + RING_T)), C_RING[0], C_RING[1], 0.9)
    f.path(fl(box(-R_SK, B_SK0, R_SK, B_SK0 + SK_LEN["B"])), C_SK[0], C_SK[1], 0.9)
    f.text(0, 2.0, "뒤판", "s")
    f.text(0, -8.5, "안내틀", "s")
    # 홈 난 팔을 따라 자른 모습
    y2 = top - 12.0 * sc + 40
    f.text(20, y2, "홈 난 팔을 따라 자른 모습(아래가 뒤판, 위가 앞). 왼쪽 굴대가 받침점, 핀은 홈 속에서 좌우로 오가요", "t", "start", px=True)
    s3 = 3.4
    f.at(330, y2 + 18 + 61.0 * s3, s3)

    def cut(m):
        q = m.translate((-P[0], -P[1], 0)).rotate((0, 0, -lev))
        return K.D.man_slice(q.translate((0, -0.03, 0)).rotate((-90.0, 0.0, 0.0)), 0.0)
    f.path(box(-22.0, -K.BOARD_T, 100.0, 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    st = statics()
    mv = movers(POSE)
    for m, c_ in ((st["받침틀"], C_BASE), (mv["원판"], C_DISC), (mv["벨 크랭크"], C_BELL), (st[f"{P_H} 꼬치"], C_SK), (st[f"{P_H} 고리"], C_RING), (st["넓은 고리"], C_CAP), (mv["손잡이 꼬치"], C_SK)):
        q = cut(m).intersection(box(-22.0, -K.BOARD_T - 3.0, 100.0, 70.0))
        if not q.is_empty:
            f.path(q, c_[0], c_[1], 1.0, 0.96)
    f.label(sl, 52.0, 88, 56, "손잡이 꼬치", "start", "s")
    f.label(sl + 4.0, STF - 0.5, 88, 40, "크랭크 핀", "start", "s")
    f.label(S_HI + 9, LB + 3, 104, 30, "홈 난 팔", "start", "s")
    f.label(sl + 6.0, DB + 2.5, 104, 12, "원판", "start", "s")
    f.label(-10.0, 18.0, -34, 24, "긴 통", "end", "s")
    f.label(-6.0, 12.0, -34, 12, "받침점 굴대", "end", "s")
    f.label(4.0, D_RING["P"] + 1, 12, 46, "얇은 고리", "start", "s")
    # 그래프
    y3 = y2 + 18 + 68.0 * s3 + 50
    angs = list(range(0, 361))
    ys = [state(POSE + a)[4] - Y_LO for a in angs]
    vs = [state(POSE + a + 0.5)[4] - state(POSE + a - 0.5)[4] for a in angs]
    marks, i = [], 0
    while i < 360:
        j = i
        while j < 360 and (vs[j] > 0) == (vs[i] > 0):
            j += 1
        if j - i > 40:
            marks.append((i, j, "올라감(천천히)" if vs[i] > 0 else "내려옴(빨리)", "#fb923c" if vs[i] > 0 else "#38bdf8"))
        i = j
    draw_motion(f, 60, y3, 880, 150, angs, ys, vs, marks)
    yn = y3 + 150 + 62
    K.notes(f, yn, [
        "초록 = 받침틀(굴대 둘과 안내틀 한 몸), 파랑 = 원판과 크랭크 핀, 노랑 = 벨 크랭크, 빨강 = 매단 막대, 주황 = 미끄럼 블록, 보라 = 넓은 고리, 회색 = 얇은 고리, 갈색 = 꼬치.",
        f"꼬치 자리(파란 글자): 원판 축 {O_H}, 벨 크랭크 축 {P_H}, 받침틀 붙잡기 {'·'.join(T_HS)}. 점선 노랑 = 막대가 가장 낮을 때와 가장 높을 때 벨 크랭크 자리.",
        "그림은 책의 그림과 같은 순간이에요. 그래프는 손잡이를 시계 반대 방향으로 고르게 돌릴 때이고, 거꾸로 돌리면 올라갈 때가 더 빨라요.",
    ], x=20)
    f.h = yn + 3 * 18 + 14
    return [f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"), draw_parts(), draw_steps()]


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {len(PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)

    def put(g, x, y, s, col, extra=()):
        c = g.bounds
        f.at(x - (c[0] + c[2]) / 2 * s, y + (c[1] + c[3]) / 2 * s, s)
        f.path(g, col[0], col[1], 1.1)
        for e, fl in extra:
            f.path(e, fl, col[1], 1.0)
        return c
    f.text(20, 62, "① 받침틀 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    c = put(base_plan(), 200, 250, 2.3, C_BASE, [(circ(JO / 2, *O).difference(K.fit_hole(*O)), "#86efac"), (circ(JP / 2, *P).difference(K.fit_hole(*P)), "#86efac")] + [(r_, "#a7f3d0") for r_ in _rail2d()] + [(circ(5.5, *t).difference(K.fit_hole(*t)), "#86efac") for t in TS])
    f.dimension(GX - RO_, c[1] - 6, GX + RO_, c[1] - 6, f"{2 * RO_:g}", (0, 14))
    f.text(200, 450, f"굴대 지름 {JO:g}·{JP:g}, 높이 {OJ_TIP:.1f}·{PJ_TIP:.1f}, 안내틀 높이 {RAIL_T:g} mm", "s", px=True)
    f.text(390, 62, "② 벨 크랭크 1개 (앞면이 바닥, 긴 통이 위)", "t", "start", px=True)
    g = affinity.rotate(bell_plan().difference(unary_union([slot_plan(), K.fit_hole(0, -A)])), 122.0, origin=(0, 0))
    e_ = _pt((0, 0), A, 32.0)
    c = put(g, 540, 215, 2.3, C_BELL, [(circ(HUB_R).difference(circ(BP / 2)), "#fcd34d"), (circ(R_EYE - 0.1, *e_).difference(K.fit_hole(*e_)), "#fcd34d")])
    f.label(e_[0], e_[1] + 6, 24, 52, f"짧은 팔 {A:g}", "middle", "s")
    q = _pt((0, 0), 50, 122)
    f.label(q[0], q[1], -4, 82, f"홈 폭 {2 * S_HALF:g}, 길이 {S_HI - S_LO + 2 * S_HALF:.1f}", "start", "s")
    f.text(540, 372, f"두께 {LT:g}, 긴 통 {LF - LHB:.1f}, 가운데 구멍 지름 {BP:g} mm", "s", px=True)
    f.text(720, 62, "③ 원판 1개 (뒷면이 바닥, 핀이 위)", "t", "start", px=True)
    put(disc_plan().difference(circ(BO / 2)), 850, 160, 2.3, C_DISC, [(circ(R_COL, E, 0), "#93c5fd"), (circ(R_PIN, E, 0).difference(K.fit_hole(E, 0)), "#60a5fa"), (circ(HUB_O).difference(circ(BO / 2)), "#bfdbfe")])
    f.dimension(0, -RD - 4, E, -RD - 4, f"{E:g}", (0, 14))
    f.text(850, 274, f"지름 {2 * RD:g}, 두께 {DT:g}, 핀 지름 {2 * R_PIN:g}, 핀 끝 높이 {STF - DB:.1f} mm", "s", px=True)
    f.text(720, 312, "④ 매단 막대 1개 (눕혀서)", "t", "start", px=True)
    c = put(rod_plan(), 850, 352, 2.3, C_ROD)
    f.dimension(0, c[1] - 4, L, c[1] - 4, f"{L:g}", (0, 14))
    f.text(850, 414, f"두께 {RT:g} mm", "s", px=True)
    f.text(390, 420, "⑤ 미끄럼 블록 1개 (넓은 뒷면이 바닥)", "t", "start", px=True)
    b = box(-BW, -BDN, BW, BUP)
    put(b, 470, 495, 2.3, C_BLK, [(box(-NW, -BDN, -TRO, BUP), "#fdba74"), (box(TRO, -BDN, NW, BUP), "#fdba74"), (K.fit_hole(), "#ffffff")])
    f.at(600, 530, 2.3)
    f.path(affinity.translate(block_sec(), 0, -BK0), C_BLK[0], C_BLK[1], 1.0)
    f.text(600, 550, "끝에서 본 모양", "s", px=True)
    f.text(470, 556, f"{2 * BW:g}, {BUP + BDN:g}, 높이 {BKT - BK0:g} mm", "s", px=True)
    f.text(720, 452, "⑥ 넓은 고리 1개", "t", "start", px=True)
    put(cap_plan(), 850, 502, 2.3, C_CAP)
    f.text(850, 544, f"지름 {2 * R_CAP:g}, 두께 {CAP_T:g} mm", "s", px=True)
    y0 = 600
    f.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    where = {SK_LEN["E"]: "벨 크랭크 짧은 팔 끝 구멍", H_LEN: "크랭크 핀 구멍"}
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(28, yy, f"{sk['len']} mm {sk['count']}개: " + (f"{', '.join(sk['at'])} 구멍" if sk["at"] else where.get(sk["len"], "블록 구멍")), "t", "start", px=True)
        f.text(28, yy + 18, sk["use"], "s", "start", px=True)
    f.text(560, y0 + 32, f"멈춤 고리 얇은 것(2 mm): {RINGS[2]}개", "t", "start", px=True)
    f.text(560, y0 + 56, "두꺼운 고리와 더 살 것은 없어요.", "t", "start", px=True)
    f.text(560, y0 + 80, "모두 256 mm 출력판 안에 들어가요.", "s", "start", px=True)
    f.h = y0 + 32 + 44 * len(SKEWERS) + 14
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi = POSE
    c, lev, sl, ey, y = state(phi)
    bs, rl = [base_plan()], _rail2d()
    dk, cp = [_disc2d(phi), _pin2d(phi)], affinity.translate(cap_plan(), *O)
    bl, br, rd = _blk2d(y), _bell2d(lev), _rod2d(ey, y)
    pe, pb = circ(R_SK, *ey), circ(R_SK, GX, y)
    hand = circ(R_SK + 0.4, *c)
    al = [O_H, P_H, *T_HS]
    ttl = "옆모습(왼쪽 뒤판, 오른쪽 앞)"
    b0 = [("뒤판", K.BOARD_T, "board"), ("받침틀", PT, "old")]
    old3 = bs + rl + dk + [cp]
    steps = [
        dict(cap=CUT + " 무대는 뒤로 눕혀요.", text=[(0.0, 90.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침틀을 대고 {O_H} 에 {SK_LEN['O']} mm, {P_H} 에 {SK_LEN['P']} mm, {'·'.join(T_HS)} 에 {SK_LEN['T']} mm 꼬치를 꼭 끼워요.", new=bs + rl, sk=al),
        dict(cap=f"원판을 크랭크 핀이 앞으로 오게 {O_H} 굴대에 끼우고 넓은 고리로 멈춰요.", new=dk + [cp], old=bs + rl, sk_old=al,
             stack=b0 + [("", DB - PT, "gap"), ("원판과 허브", DH - DB, "new"), ("넓은 고리", CAP_T, "new")], stack_title=ttl),
        dict(cap=f"블록에 {SK_LEN['B']} mm 꼬치를 꽂고, 안내틀 위쪽 끝에서 아래로 밀어 넣어요.", new=[bl, pb], old=old3, sk_old=al, arrows=[(GX, y + 46, GX, y + 16)]),
        dict(cap=f"벨 크랭크 짧은 팔 끝에 {SK_LEN['E']} mm 꼬치를 꽂아요. 홈에 크랭크 핀을 넣으며 {P_H} 굴대에 끼우고 얇은 고리로 멈춰요.", new=[br, pe, ring2d(*P)], old=old3 + [bl, pb], sk_old=al,
             stack=b0 + [("긴 통", LB - PT, "new"), ("두 팔", LT, "new"), ("고리", RING_T, "ring")], stack_title=ttl),
        dict(cap="매단 막대를 두 꼬치에 걸고 얇은 고리 둘로 멈춰요.", new=[rd, ring2d(*ey), ring2d(GX, y)], old=old3 + [bl, br, ring2d(*P)], sk_old=al,
             stack=[("벨 크랭크", LT, "old"), ("", RB - LF, "gap"), ("막대", RT, "new"), ("고리", RING_T, "ring")], stack_title="위 핀 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=f"{H_LEN} mm 꼬치를 크랭크 핀 구멍에 끝까지 꽂아요. 손잡이예요.", new=[hand], old=old3 + [bl, br, rd] + [ring2d(*q) for q in (P, ey, (GX, y))], sk_old=al),
        dict(cap="무대를 세우고 천천히 돌려요. 올라갈 때와 내려올 때 빠르기를 견줘 봐요.", old=old3 + [bl, br, rd, hand] + [ring2d(*q) for q in (P, ey, (GX, y))], sk_old=al,
             spin=[(O[0], O[1], 32.0, 190, 260)], arrows=[(66.0, 45.0, 66.0, 75.0), (72.0, 75.0, 72.0, 45.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("C", "T"), rows=(1, 15), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    S = GUIDE["steps"]
    sk, st, mv = skewers(), statics(), movers(POSE)
    skd = lambda k, h: dict(kind="skewer", len=SK_LEN[k], at=h, solid=sk[f"{h} 꼬치"])   # noqa: E731
    pr = lambda n_, m: dict(kind="print", file=f"156-{n_}.stl", solid=m)   # noqa: E731
    rg = lambda m: dict(kind="ring", t=2, solid=m)   # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.12),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[pr("base", base_solid()), skd("O", O_H), skd("P", P_H)] + [skd("T", h) for h in T_HS]),
            dict(text=S[2], add=[pr("disc", mv["원판"]), pr("cap", st["넓은 고리"])]),
            dict(text=S[3], add=[pr("block", mv["블록"]), dict(kind="skewer", len=SK_LEN["B"], solid=mv["아래 핀 꼬치"])]),
            dict(text=S[4], add=[pr("bell", mv["벨 크랭크"]), dict(kind="skewer", len=SK_LEN["E"], solid=mv["위 핀 꼬치"]), rg(st[f"{P_H} 고리"])]),
            dict(text=S[5], add=[pr("rod", mv["매단 막대"]), rg(mv["위 핀 고리"]), rg(mv["아래 핀 고리"])]),
            dict(text=S[6], add=[dict(kind="skewer", len=H_LEN, solid=mv["손잡이 꼬치"])]),
            dict(text=S[7], add=[]),
        ])
