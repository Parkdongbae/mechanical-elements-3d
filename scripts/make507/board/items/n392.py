# 392 실톱 기계 — 출력만으로 만들기
# 돌림 바퀴(크랭크)를 돌리면 연결 막대가 톱 막대의 아래 끝을 올렸다 내렸다 하고, 톱 막대 위 끝은 위 팔에 건 고무줄(원본의 용수철)이 늘 위로 당겨요.
# 톱을 둘러싼 틀 없이 톱 하나만 움직여요. 원본: src/mm507/models/m392.ts, 설계표 docs/mm507-sheets/392.md. 원본과 다른 것은 GUIDE["simplify"].
# 곧은 안내: 솟은 벽 없이 톱의 좁은 긴 홈 둘을 꼬치 둘(K10, K14)에 걸고, 위 꼬치에 마개를 끼워 앞으로 안 빠지게 함. 못과 마개가 톱 너비 안이라 톱 옆면 옆에 고정된 모서리가 없음.
# 작업대는 톱 양옆의 선반 둘(손가락이 톱 옆에 닿아도 안 닿는 거리)과 톱 뒤 본판에 새긴 금.
# 바퀴 위 절반은 본의 둥근 자리에 앞면 높이를 맞춰 들어가 연결 막대 밑에 가장자리가 없고, 아래 절반은 드러나 손가락으로 둘레를 밀어 돌림.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 크랭크 각 th(도)는 반시계가 +, 0도는 핀이 오른쪽. 모든 자세는 th 하나로 정해짐.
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

NO = 392
NAME = "실톱 기계"
MODEL = "m392"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_AX = "K4"                                                 # 바퀴 축
H_G = "K10"                                                 # 톱 아래 안내 꼬치(톱의 긴 홈 속에서 끝남)
H_U = "K14"                                                 # 톱 위 안내 꼬치(앞에 마개)
H_PN = ["G5", "O5", "H5", "N5", "G7", "O7", "G14", "O14", "G15", "O15", "J15", "L15"]               # 본을 붙드는 짧은 꼬치
OO = K.hole(H_AX)                                           # (0, 50)
Y_G = K.hole(H_G)[1]                                        # 110
Y_U = K.hole(H_U)[1]                                        # 150
R, L = 12.0, 36.0                                           # 크랭크 반지름, 연결 막대(핀 사이): 원본 0.25 대 0.75 의 비 그대로
RD = 26.0                                                   # 바퀴 반지름
HOLE_R = RD + 0.8                                           # 본의 바퀴 자리(위 절반)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
DZ = (0.6, 9.0)                                             # 바퀴
PAN_Z = 9.0                                                 # 본 앞면(바퀴 앞면과 같음)
CB_R, CB_Z = 5.8, 6.8                                       # 바퀴 가운데의 고리 자리
SZ = (9.6, 20.6)                                            # 톱 막대, 크랭크 돌기의 앞면
LEDGE_Z = 21.0                                              # 작업대 선반의 앞면
CAP_Z = (SZ[1] + 0.6, SZ[1] + 11.6)                         # 위 마개
CAP_R, CAP_HOLE = 6.0, 9.0
Z_STEP = 12.0                                               # 톱의 홈: 이보다 뒤는 좁고(꼬치가 닿는 곳) 앞은 넓음
LZ = (21.2, 27.2)                                           # 연결 막대
QZ = (27.4, 29.4)                                           # 연결 막대 앞의 고리 둘
SK_AX, SK_G, SK_PN, SK_U, SK_CP, SK_SP = 15, 20, 15, 35, 30, 15
AX_END = -K.BOARD_T + SK_AX                                 # 9
G_END = -K.BOARD_T + SK_G                                   # 14: 톱 속
PN_END = -K.BOARD_T + SK_PN                                 # 9
U_END = -K.BOARD_T + SK_U                                   # 29: 마개 속
CP_Z = (DZ[0], DZ[0] + SK_CP)                               # 크랭크 핀 0.6 에서 30.6
SP_Z = (30.2 - SK_SP, 30.2)                                 # 톱 아래 핀 15.2 에서 30.2(톱 막힌 구멍 바닥)
BOSS_R = 6.0

# ═════════════════ 톱 막대(아래 핀이 원점, 위로) ═════════════════
BHW, B_LO = 9.3, 8.0                                        # 반폭, 핀에서 아래 끝(둥근 끝)
BHW_LO, U_WIDE = 8.0, (40.0, 44.0)                          # 아래쪽 반폭(연결 막대 눈과 같은 둥근 끝), 넓어지는 자리
PEG_U, B_TOP = 101.0, 107.0                                 # 고무줄 걸이 못, 위 끝
PEG_D, PEG_HD, PEG_H = 8.0, 11.0, 4.0                       # 톱 걸이 못: 목 지름, 머리 지름, 목 길이
S_MID = OO[1] + math.sqrt(L * L - R * R)
S_LO, S_HI = OO[1] + L - R, OO[1] + L + R                   # 아래 핀 높이 74 ~ 98
SLOT_U0, SLOT_U1 = Y_G - S_HI - 0.3, Y_G - S_LO + 0.3       # 11.7 ~ 36.3
UP_U0, UP_U1 = Y_U - S_HI - 0.3, Y_U - S_LO + 0.3           # 51.7 ~ 76.3
SLOT_W, SLOT_WF = K.TURN_D, 7.0                             # 뒤(꼬치가 닿음), 앞(닿지 않음)
TOOTH_U0, TOOTH_P, TOOTH_N = 44.0, 6.0, 8                   # 앞면에 새긴 톱니

# ═════════════════ 본판, 작업대 ═════════════════
PAN_X, PAN_Y1, ARM_X, PAN_NECK = 46.0, 165.0, 30.0, 238.0
Y_A = 230.0                                                 # 위 고무줄 걸이 못
AN_D, AN_HD, AN_H = 12.0, 15.0, SZ[1] + 4.0 - PAN_Z         # 위 걸이 못(목 높이를 톱의 못과 같게)
TAB = (125.0, 135.0)                                        # 작업대 선반의 아래, 위
TAB_IN = BHW + 17.0                                         # 선반 안쪽 끝(톱 옆에 붙은 지름 16 손가락이 안 닿음)
WOOD = [box(-44.0, TAB[1] - 0.5, -TAB_IN - 2.0, TAB[1] + 4.0), box(TAB_IN + 2.0, TAB[1] - 0.5, 44.0, TAB[1] + 4.0)]
BAND_FREE = 25.0                                            # 고무줄의 눌러 편 길이
BAND_N = (0.4, 2.0)                                         # 고무줄 당김 어림값(가장 짧을 때, 가장 길 때)
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 8)


def move(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)) if deg else g, x, y)


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


# ═════════════════ 자세 ═════════════════
def pin_p(th):
    return (OO[0] + R * math.cos(th * DEG), OO[1] + R * math.sin(th * DEG))


def pin_s(th):
    p = pin_p(th)
    return (0.0, p[1] + math.sqrt(L * L - p[0] ** 2))


def link_deg(th):
    p, s = pin_p(th), pin_s(th)
    return math.degrees(math.atan2(s[1] - p[1], s[0] - p[0]))


def band_len(th):
    return Y_A - (pin_s(th)[1] + PEG_U)


def band_force(th):
    lo, hi = Y_A - S_HI - PEG_U, Y_A - S_LO - PEG_U
    return BAND_N[0] + (BAND_N[1] - BAND_N[0]) * (band_len(th) - lo) / (hi - lo)


ASM = 0.0
POSES = [float(v) for v in range(0, 360, 10)]


# ═════════════════ 평면 윤곽 ═════════════════
def saw_outline():
    """아래는 핀을 가운데로 한 반지름 8 의 둥근 끝(연결 막대 눈과 같아 모서리가 안 튀어나옴), 위로 가며 조금 넓어짐"""
    a, b = U_WIDE
    body = Polygon([(-BHW_LO, 0.0), (BHW_LO, 0.0), (BHW_LO, a), (BHW, b), (BHW, B_TOP - 3.0), (-BHW, B_TOP - 3.0), (-BHW, b), (-BHW_LO, a)])
    return unary_union([circ(B_LO, n=96), body, rounded(-BHW, B_TOP - 8.0, BHW, B_TOP, 2.5)])


def slot_plan(w=SLOT_W):
    return unary_union([LineString([(0.0, a), (0.0, b)]).buffer(w / 2, 32) for a, b in ((SLOT_U0, SLOT_U1), (UP_U0, UP_U1))])


def saw_plan_local():
    return saw_outline().difference(slot_plan())


def teeth_plan():
    """아래로 향한 무딘 톱니(앞면에 얕게 새김)"""
    return unary_union([Polygon([(5.5, TOOTH_U0 + TOOTH_P * j + 5.0), (6.9, TOOTH_U0 + TOOTH_P * j), (6.9, TOOTH_U0 + TOOTH_P * j + 5.0)]).buffer(-0.2).buffer(0.2, 4) for j in range(TOOTH_N)])


def rod_outline():
    """연결 막대(크랭크 핀이 원점, +x 쪽이 톱 핀)"""
    return unary_union([circ(8.0, n=96), circ(8.0, (L, 0.0), 96), box(0.0, -6.0, L, 6.0)])


def rod_plan_local():
    return rod_outline().difference(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(L, 0.0)]))


def panel_outline():
    return unary_union([rounded(-PAN_X, OO[1], PAN_X, PAN_Y1, 3.0), rounded(-ARM_X, PAN_Y1 - 6.0, ARM_X, PAN_NECK, 5.0)])


def panel_holes():
    return [K.hole(h) for h in (*H_PN, H_G, H_U)]


def panel_plan():
    return panel_outline().difference(circ(HOLE_R, OO, 240))


def ledge_plan():
    """작업대 선반 둘과 그 위의 자를 나무(본판과 한 몸)"""
    return unary_union([box(-PAN_X, TAB[0], -TAB_IN, TAB[1]), box(TAB_IN, TAB[0], PAN_X, TAB[1]), *WOOD])


def table_lines():
    """톱 뒤 본판에 새기는 작업대 윗선과 아랫선(선반 둘을 잇는 상판, 가운데는 톱이 지나는 구멍)"""
    out = [LineString([(s * 6.5, y), (s * (TAB_IN - 0.5), y)]).buffer(0.6, 4) for s in (-1, 1) for y in (TAB[0] + 0.6, TAB[1] - 0.6)]
    out += [LineString([(s * 6.5, TAB[0] + 0.6), (s * 6.5, TAB[1] - 0.6)]).buffer(0.6, 4) for s in (-1, 1)]
    return unary_union(out)


def wheel_marks():
    """바퀴 앞면의 얕은 새김: 테 안쪽 둥근 금, 바퀴살 넷(크랭크 팔 쪽은 핀까지)"""
    ring = circ(20.5, n=128).difference(circ(19.3, n=128))
    spk = [LineString([(8.5 * math.cos(a * DEG), 8.5 * math.sin(a * DEG)), (19.6 * math.cos(a * DEG), 19.6 * math.sin(a * DEG))]).buffer(1.6, 8) for a in (90, 180, 270)]
    return unary_union([ring, *spk, LineString([(6.5, 0.0), (R, 0.0)]).buffer(3.0, 16)]).difference(circ(CB_R + 2.4))


# ═════════════════ 입체 ═════════════════
def peg_solid(x, y, z0, d, hd, h):
    """고무줄 걸이 못: 머리는 45도로 넓어짐(받침 없이 뽑힘)"""
    a, b = d / 2, hd / 2
    prof = [(0.0, -0.01), (a, -0.01), (a, h), (b, h + b - a), (b, h + b - a + 1.0), (0.0, h + b - a + 1.0)]
    return mf.Manifold.revolve(mf.CrossSection([prof]), 64).translate((x, y, z0))


@lru_cache(None)
def panel_local():
    m = K.prism(panel_plan(), 0.0, PAN_Z) + K.prism(ledge_plan(), PAN_Z - 0.01, LEDGE_Z) + peg_solid(0.0, Y_A, PAN_Z, AN_D, AN_HD, AN_H)
    m -= K.prism(table_lines(), PAN_Z - 0.8, PAN_Z + 0.005)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c)
    return m


@lru_cache(None)
def saw_local():
    m = K.prism(saw_plan_local(), *SZ) - cyl(K.FIT_D / 2, SP_Z[0], SZ[1] + 1.0)
    m -= K.prism(slot_plan(SLOT_WF), Z_STEP, SZ[1] + 1.0)
    m -= K.prism(teeth_plan(), SZ[1] - 1.0, SZ[1] + 1.0)
    return m + peg_solid(0.0, PEG_U, SZ[1], PEG_D, PEG_HD, PEG_H)


@lru_cache(None)
def wheel_local():
    """바퀴(축이 원점, 크랭크 돌기가 +x)"""
    m = cyl(RD, *DZ, n=240) + cyl(BOSS_R, DZ[1] - 0.01, SZ[1], (R, 0.0), 96)
    m -= cyl(K.TURN_D / 2, DZ[0] - 1, DZ[1] + 1)
    m -= cyl(CB_R, CB_Z, DZ[1] + 1)
    m -= cyl(K.FIT_D / 2, DZ[0] - 1, SZ[1] + 1, (R, 0.0))
    return m - K.prism(wheel_marks().difference(circ(BOSS_R, (R, 0.0))), DZ[1] - 0.8, DZ[1] + 0.005)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan_local(), *LZ)


@lru_cache(None)
def cap_local():
    return cyl(CAP_R, 0.0, CAP_Z[1] - CAP_Z[0]) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE)


def wheel_at(th):
    return wheel_local().rotate((0.0, 0.0, th)).translate((OO[0], OO[1], 0.0))


def saw_at(th):
    return saw_local().translate((0.0, pin_s(th)[1], 0.0))


def rod_at(th):
    p = pin_p(th)
    return rod_local().rotate((0.0, 0.0, link_deg(th))).translate((p[0], p[1], 0.0))


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0) \
        - K.prism(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), -K.BOARD_T - 1, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "위 마개": cap_local().translate((*K.hole(H_U), CAP_Z[0])),
         "위 안내 꼬치": sk(K.hole(H_U), -K.BOARD_T, U_END),
         "바퀴 축 꼬치": sk(OO, -K.BOARD_T, AX_END), "축 고리": ring_solid(OO, CB_Z, CB_Z + 2.0), "톱 안내 꼬치": sk(K.hole(H_G), -K.BOARD_T, G_END)}
    for h in H_PN:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, PN_END)
    return d


def movers(th):
    p, s = pin_p(th), pin_s(th)
    return {"돌림 바퀴": wheel_at(th), "크랭크 핀": sk(p, *CP_Z), "톱 막대": saw_at(th), "톱 핀": sk(s, *SP_Z), "연결 막대": rod_at(th),
            "크랭크 고리": ring_solid(p, *QZ), "톱 핀 고리": ring_solid(s, *QZ)}


# ═════════════════ 끼임 ═════════════════
SAME = "연결 막대 길이와 크랭크 반지름은 꼬치 자리로 정해져 윤곽 오차에 안 바뀜(놀음은 따로 줌)"


PSIMP = float(__import__("os").environ.get("N392_SIMP", "0.03"))   # 끼임 셈 윤곽을 줄이는 허용 어긋남(mm). 셈 시간 때문. 0 으로 두면 줄이지 않은 윤곽


def pinch_bodies(e):
    fat = lambda g: (g.buffer(e, 8) if e else g).simplify(PSIMP)                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 96))                                           # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "본": ("fix", fat(unary_union([panel_outline(), circ(RD, OO, 360)])), PAN_Z),   # 앞면 높이가 같은 바퀴가 둥근 자리를 틈 0.8 로 메워 한 면으로 봄(바퀴 자리 안의 아래 모서리는 실제에는 없음)
            "작업대 선반": ("fix", fat(ledge_plan()), LEDGE_Z),
            "위 마개": ("fix", d(K.hole(H_U), CAP_R), CAP_Z[1]),
            "위 안내 꼬치": ("fix", d(K.hole(H_U), K.SKEWER_D / 2), U_END),
            "위 걸이 못": ("fix", d((0.0, Y_A), AN_HD / 2), PAN_Z + AN_H + (AN_HD - AN_D) / 2 + 1.0),
            "축 고리": ("fix", d(OO, K.RING_OD / 2), CB_Z + 2.0),
            "바퀴 축 꼬치": ("fix", d(OO, K.SKEWER_D / 2), AX_END),
            "톱 안내 꼬치": ("fix", d(K.hole(H_G), K.SKEWER_D / 2), G_END),
            "돌림 바퀴": ("c", fat(circ(RD, n=360)), DZ[1]),
            "크랭크 돌기": ("c", d((R, 0.0), BOSS_R), SZ[1]),
            "톱 막대": ("s", fat(saw_outline()), SZ[1]),
            "톱 걸이 못": ("s", d((0.0, PEG_U), PEG_HD / 2), SZ[1] + PEG_H + (PEG_HD - PEG_D) / 2 + 1.0),
            "톱 핀 고리": ("s", d((0.0, 0.0), K.RING_OD / 2), SP_Z[1]),
            "연결 막대": ("l", fat(rod_outline()), LZ[1]),
            "크랭크 고리": ("l", d((0.0, 0.0), K.RING_OD / 2), QZ[1])}


def fn_path(th, e):
    return {"c": (th, OO), "s": (0.0, pin_s(th)), "l": (link_deg(th), pin_p(th))}


def paths():
    """바퀴를 돌리든 톱 막대를 직접 잡고 밀든 움직임은 같음. 손 자리를 따로 주지 않아 걸음마다 가장 많이 가는 점(힘이 가장 세게 나오는 쪽)으로 셈하므로 톱을 잡고 미는 길(손이 덜 감)도 이 값 안에 듦"""
    return [X.Path("바퀴를 돌리거나 톱 막대를 밀기", fn_path, 0.0, 360.0, "loop", same=SAME)]


def pinch_plays():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]       # noqa: E731
    return {"c": ends(p, p), "s": [(0.0, p, 0.0), (0.0, -p, 0.0)], "l": ends(p, p)}


PIN_R = 11.0                                                # 핀으로 이어진 짝에서 도려내는 핀 둘레 반지름
PINNED = (("톱 막대", (0.0, 0.0)), ("연결 막대", (L, 0.0)))   # 몸마다 제 좌표의 핀 자리


def pinch_skip():
    own = "제 자리(홈)에 든 꼬치"
    out = {frozenset(q): own for q in (("톱 막대", "톱 안내 꼬치"), ("톱 막대", "위 안내 꼬치"), ("돌림 바퀴", "바퀴 축 꼬치"), ("돌림 바퀴", "축 고리"))}
    out[frozenset(n for n, _ in PINNED)] = f"핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 {PIN_R:g} 만 뺌)"
    return out


@lru_cache(None)
def static_union():
    """움직이지 않는 입체를 하나로 합친 것(서로 겹침 0 이라 확인 결과는 같고 셈만 가벼움). 뒤판은 구멍(손가락이 못 드는 5.35)을 메운 통판으로 바꿈"""
    slab = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BASE_TOP, K.BOARD_T)).translate((K.BOARD_X[0], K.BASE_TOP, -K.BOARD_T))
    u = mf.Manifold.batch_boolean([slab, *[m for n, m in statics().items() if n != "뒤판"]], mf.OpType.Add)
    u.num_tri()                                             # 지금 한 번만 셈해 둠
    return u


def pinch_solids(path, t, e):
    """입체 확인에 쓰는 것(합친 고정 입체와 움직이는 입체 하나하나)"""
    return [static_union(), *movers(t % 360.0).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def pin_nip():
    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p, 96)), all_[n][2]) for n, p in PINNED}
    return X.Pinch(bodies, paths(), plays={k: v for k, v in pinch_plays().items() if k in ("s", "l")}, rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="392-panel.stl", label="본판(위 팔, 걸이 못, 작업대 선반과 자를 나무가 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 선반과 못이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="392-saw.stl", label="톱 막대(새긴 톱니, 긴 홈, 고무줄 못이 한 몸)", count=1, make=lambda: flat_make(saw_local()),
         pose="평평한 뒷면을 바닥에 놓고 못이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움, 눈에 띄는 색"),
    dict(file="392-wheel.stl", label="크랭크 바퀴(돌림 바퀴)", count=1, make=lambda: flat_make(wheel_local()),
         pose="평평한 뒷면을 바닥에 놓고 돌기가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움"),
    dict(file="392-rod.stl", label="연결 막대", count=1, make=lambda: flat_make(rod_local()),
         pose="평평하게 눕혀 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움, 눈에 띄는 색"),
    dict(file="392-cap.stl", label="위 안내 마개", count=1, make=lambda: flat_make(cap_local().rotate((180.0, 0.0, 0.0))), pose="막힌 앞면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹"),
]
N15 = len(H_PN) + 2
SKEWERS = [
    dict(len=SK_U, count=1, use="톱의 위 긴 홈이 걸리는 안내 꼬치(앞에 마개)", at=[H_U]),
    dict(len=SK_CP, count=1, use="바퀴와 연결 막대를 잇는 크랭크 핀", at=["돌림 바퀴"]),
    dict(len=SK_G, count=1, use="톱의 아래 긴 홈이 걸리는 안내 꼬치", at=[H_G]),
    dict(len=SK_PN, count=N15, use=f"본판 붙들기 {len(H_PN)}개, 바퀴 축 1개, 톱과 연결 막대를 잇는 핀 1개", at=[*H_PN, H_AX, "톱 막대"]),
]
RINGS = {2: 3}
BUY = [("고무줄(눌러 편 길이 2.5 cm 안팎)", "1개")]
CUT_TXT = f"{SK_U} mm 꼬치 1개, {SK_CP} mm 꼬치 1개, {SK_G} mm 꼬치 1개, {SK_PN} mm 꼬치 {N15}개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="크랭크 바퀴가 돌면 바퀴 위의 핀이 둥글게 돌고, 핀에 걸린 연결 막대가 톱의 아래 끝을 밀어 올리고 끌어내려요. "
              "톱의 위 끝은 위 팔에 건 고무줄이 늘 위로 당겨요. 그래서 톱을 둘러싼 큰 틀이 없어도 톱이 팽팽하게 당겨진 채 위아래로 오가요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 본판을 뒤판에 대고 {SK_PN} mm 꼬치 {len(H_PN)}개를 {', '.join(H_PN)} 구멍에 앞 끝이 판과 나란해지게 꽂아요.",
        f"{SK_U} mm 꼬치 1개를 {H_U} 구멍에, {SK_G} mm 꼬치 1개를 {H_G} 구멍에 뒤판 뒷면까지 꽂아요. 이 두 꼬치가 톱의 긴 홈에 들어가 톱을 곧게 이끌어요.",
        f"{SK_PN} mm 꼬치 1개를 {H_AX} 구멍(바퀴 축)에 꽂아요. {SK_CP} mm 꼬치 1개를 바퀴의 돌기 구멍에 뒷면과 꼭 맞게 끼워 크랭크 핀을 만들어요. 바퀴를 축에 끼우고 2 mm 고리를 가운데의 오목한 자리에 눌러 넣어요. 바퀴가 술술 돌아야 해요.",
        f"톱 막대의 아래 막힌 구멍에 {SK_PN} mm 꼬치 1개를 바닥까지 꽂아요. 톱 막대의 위아래 긴 홈을 두 안내 꼬치에 걸어 끼워요.",
        "위 안내 꼬치 끝에 마개를 눌러 끼워요. 톱이 술술 움직일 만큼만 눌러요.",
        "연결 막대를 크랭크 핀과 톱의 핀에 걸어요. 두 핀에 2 mm 멈춤 고리를 하나씩 눌러 끼워요.",
        "고무줄의 한쪽 끝을 톱 막대 위의 못에, 다른 쪽 끝을 위 팔의 못에 걸어요. 바퀴 아래쪽 둘레에 손가락을 대고 천천히 밀어 돌리면 톱이 작업대 사이를 지나 오르내려요.",
    ],
    ask=["바퀴를 한 바퀴 돌리면 톱은 몇 번 오르내릴까요? 크랭크 핀이 바퀴 가운데에서 더 멀면 톱의 움직임은 어떻게 될까요?",
         "고무줄이 가장 길 때와 가장 짧을 때 손끝에 느껴지는 힘은 어떻게 다를까요? 진짜 실톱의 얇은 톱날은 위에서 당겨 주지 않으면 어떻게 될까요?"],
    simplify=[
        "원본의 용수철은 고무줄로 대신해요. 고무줄은 톱 위 끝을 늘 위로 당겨요.",
        "원본의 얇은 톱날은 당겨 주어야 곧게 서요. 여기서 뽑은 톱은 두꺼워서 고무줄이 없어도 휘지 않고 연결 막대를 따라 움직여요. 고무줄은 위에서 당기는 모습을 보여 주는 것이에요.",
        "원본의 아래 미끄럼쇠, 톱날, 위 미끄럼쇠는 한 몸의 톱 막대로 만들었어요. 원본의 안내 막대는 손가락이 끼지 않게 없애고, 톱의 긴 홈 둘을 꼬치 둘에 걸었어요.",
        "원본의 작업대는 다리 달린 상이고 톱날이 좁은 구멍을 지나요. 여기서는 톱 양옆의 선반 둘이 작업대이고 가운데를 넓게 비웠어요. 선반 사이의 상판은 톱 뒤에 금으로만 새겼어요. 나무는 선반 위의 두 조각이며 실제로 잘리지 않아요.",
        "원본의 크랭크 바퀴는 살이 뚫린 바퀴지만 여기서는 속이 찬 바퀴에 살을 얕게 새겼어요. 위 절반은 본판의 둥근 자리에 들어가 있어요. 받침의 다리와 오른쪽 기둥은 만들지 않았어요.",
        "톱니는 손가락이 걸리지 않게 톱 앞면에 무디게 새겼어요.",
        f"톱이 오르내리는 거리는 {2 * R:g} mm, 연결 막대의 핀 사이는 {L:g} mm예요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 본판은 길이 188 mm예요. 톱이 뻑뻑하면 긴 홈 안쪽과 톱 뒷면을 사포로 살짝 다듬어요. "
         "톱을 앞으로 세게 당기면 마개가 빠질 수 있어요. 빠지면 다시 끼우고, 자꾸 빠지면 순간접착제를 아주 조금 써요(어른과 함께). "
         "고무줄을 걸거나 뺄 때는 얼굴을 멀리 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 손 힘과 잠김 ═════════════════
def reactions(th, H):
    """톱 아래 핀에 옆 힘 H 가 걸릴 때 아래, 위 안내 꼬치가 받는 힘의 크기"""
    y = pin_s(th)[1]
    return H * abs(Y_U - y) / (Y_U - Y_G), H * abs(Y_G - y) / (Y_U - Y_G)


def push_model(th, mu, dev, sense):
    """바퀴 둘레를 미는 힘 N: 고무줄 당김, 톱과 연결 막대 무게, 톱니의 1 N 짐, 안내의 마찰, 핀과 축의 마찰을 가상 일로"""
    W = 0.35                                                       # 톱과 연결 막대 무게를 크게 봄
    ds = (pin_s(th + 0.05)[1] - pin_s(th - 0.05)[1]) / math.radians(0.1)
    beta = math.radians(link_deg(th) - 90.0)
    dbeta = math.radians(link_deg(th + 0.05) - link_deg(th - 0.05)) / math.radians(0.1)
    load = band_force(th) + W + 1.0                                # 올라갈 때 고무줄은 돕지만 가장 나쁘게 모두 더함
    S = load
    for _ in range(40):
        S = load + mu * sum(reactions(th, S * abs(math.tan(beta))))
    F_rod = S / math.cos(beta)
    F = 1.0
    for _ in range(40):
        joints = mu * (F_rod * K.TURN_D / 2 * abs(dbeta) + F_rod * K.TURN_D / 2 * abs(1.0 - dbeta) + (F_rod + F) * K.TURN_D / 2)
        F = (S * abs(ds) + joints) / (RD * math.cos(math.radians(dev)))
    return F


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        out[mu] = {f"{'왼' if s > 0 else '오른'}돌이 {d:g}도": max(push_model(th, mu, d, s) for th in range(0, 360, 5)) for s in (-1, 1) for d in (0.0, 15.0)}
    return {"바퀴 둘레 밀기": out}


def lock_table():
    """톱 막대: 연결 막대가 비스듬히 밀 때 안내의 마찰이 미는 힘을 넘는 마찰 계수"""
    out = {}
    for th in (0, 45, 135, 180, 225, 315):
        t = abs(math.tan(math.radians(link_deg(th) - 90.0)))
        out[f"바퀴 {th}도"] = min(2.0, 1.0 / max(t * sum(reactions(th, 1.0)), 1e-9))
    return {"톱 막대": out}


# ═════════════════ 부러짐, 받침 ═════════════════
def zshell(w, t):
    """폭 w, 두께 t 껍데기의 두께 방향(앞뒤) 굽힘 단면 계수"""
    return (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)


def saw_z():
    """긴 홈 자리 톱 단면의 앞뒤 굽힘 단면 계수(홈 양옆 두 띠, 앞의 넓은 홈 너비로 봄)"""
    return 2 * zshell(BHW - SLOT_WF / 2, SZ[1] - SZ[0])


def cap_moment():
    """톱 옆(연결 막대 위)을 앞으로 50 N 당길 때(톱 위 끝이 본판에 닿아 받침) 마개 자리의 가장 큰 굽힘, 마개 힘"""
    M, F = 0.0, 0.0
    for th in range(0, 360, 5):
        y = pin_s(th)[1]
        top = y + B_TOP
        for yy in np.arange(y + 8.0, Y_U, 0.5):
            k = X.HOLD * (top - yy) / (top - Y_U)
            F = max(F, k)
            M = max(M, X.HOLD * (Y_U - yy) * (top - Y_U) / (top - yy))
    return M, F


def cap_pull():
    """톱 위 못을 앞으로 50 N 당길 때(톱 아래 끝이 본판에 닿아 받침) 마개에 걸리는 가장 큰 힘"""
    return max(X.HOLD * (PEG_U + B_LO) / (Y_U - pin_s(t)[1] + B_LO) for t in range(0, 360, 5))


def side_push():
    """톱 위 못을 옆으로 50 N 밀 때: (위 안내 꼬치의 힘, 아래 안내 꼬치의 힘)"""
    top = max(X.HOLD * (pin_s(t)[1] + PEG_U - Y_G) / (Y_U - Y_G) for t in range(0, 360, 5))
    return top, top - X.HOLD


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    mid_l = (LZ[0] + LZ[1]) / 2
    sk_w = math.pi * d ** 3 / 32
    top, low = side_push()
    arm = (SZ[0] + Z_STEP) / 2 - PAN_Z                             # 본판 앞에서 꼬치가 홈의 좁은 곳(앞뒤 2.4 mm)에 닿는 가운데
    full = Z_STEP - PAN_Z                                          # 꼬치가 좁은 홈 앞 끝에서만 닿는다고 나쁘게 봄
    return [("크랭크 핀 꼬치(바퀴를 붙잡고 톱을 50 뉴턴으로 밂: 돌기 앞면에서 연결 막대 가운데까지)", H * (mid_l - SZ[1]) / sk_w, X.LIM_SK),
            ("크랭크 돌기 뿌리(같은 힘)", H * (mid_l - DZ[1]) / X.tube(BOSS_R, K.FIT_D / 2), X.LIM_X),
            ("톱 핀 꼬치(50 뉴턴)", H * (mid_l - SZ[1]) / sk_w, X.LIM_SK),
            ("바퀴 축 꼬치(바퀴를 옆으로 50 뉴턴)", H * sum(DZ) / 2 / sk_w, X.LIM_SK),
            (f"위 안내 꼬치 하나(톱 위 못을 옆으로 50 뉴턴, 지렛대로 {top:.0f} 뉴턴, 본판 앞에서 {arm:.1f} mm)", top * arm / sk_w, X.LIM_SK),
            (f"위 안내 꼬치(같은 힘, 본판 앞 {full:.1f} mm 인 좁은 홈 앞 끝에서만 닿는다고 나쁘게 봄)", top * full / sk_w, X.LIM_SK),
            (f"아래 안내 꼬치 하나({low:.0f} 뉴턴)", low * arm / sk_w, X.LIM_SK),
            ("톱 막대 앞뒤 굽힘(위 못을 50 뉴턴으로 당기거나 밀 때, 마개 자리 긴 홈 단면)", H * (S_HI + PEG_U - Y_U) / saw_z(), X.LIM_P),
            ("톱 막대 앞뒤 굽힘(연결 막대 위를 앞으로 50 뉴턴, 마개 자리)", cap_moment()[0] / saw_z(), X.LIM_P),
            ("톱 못 뿌리(50 뉴턴)", H * (PEG_H + 1.0) / X.tube(PEG_D / 2), X.LIM_X),
            ("위 팔 걸이 못 뿌리(50 뉴턴)", H * (AN_H + 1.0) / X.tube(AN_D / 2), X.LIM_X),
            ("위 팔 앞뒤 굽힘(걸이 못을 50 뉴턴으로 밀 때, 뒤판 위 끝에서)", H * (Y_A - K.BOARD_Y[1]) / zshell(2 * ARM_X, PAN_Z), X.LIM_P),
            ("작업대 선반 뿌리(앞 끝을 위아래로 50 뉴턴, 층 사이)", H * (LEDGE_Z - PAN_Z) / (((PAN_X - TAB_IN) * (TAB[1] - TAB[0]) ** 2 - (PAN_X - TAB_IN - 2 * X.WALL) * (TAB[1] - TAB[0] - 2 * X.WALL) ** 2) / 6), X.LIM_X),
            ("연결 막대 앞뒤 굽힘(가운데를 50 뉴턴)", H * L / 4 / zshell(12.0, LZ[1] - LZ[0]), X.LIM_P),
            ("연결 막대 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * 8.0 - K.TURN_D) * (LZ[1] - LZ[0])), X.LIM_P)]


def anchors():
    foot = panel_outline().intersection(box(-200, 0, 200, K.BOARD_Y[1]))
    pts = {"위 팔 끝과 못": [(-ARM_X, PAN_NECK, PAN_Z), (ARM_X, PAN_NECK, PAN_Z), (0.0, Y_A, PAN_Z + AN_H + 2.5)],
           "본판 모서리": [(s * PAN_X, y, PAN_Z) for s in (-1, 1) for y in (OO[1], PAN_Y1)],
           "작업대 선반": [(s * PAN_X, y, LEDGE_Z) for s in (-1, 1) for y in TAB]}
    return X.anchor_pull(foot, panel_holes(), pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def wheel_(th):
        return [np.array((OO[0] + r * math.cos((th + a) * DEG), OO[1] + r * math.sin((th + a) * DEG), DZ[1] + 0.05)) for r in (15.0, 23.0) for a in range(15, 360, 30)]

    def rod_(th):
        p, s = np.array(pin_p(th)), np.array(pin_s(th))
        return [np.array((*(p + u * (s - p)), LZ[1] + 0.05)) for u in np.linspace(0.2, 0.8, 8)]

    def teeth_(th):
        y = pin_s(th)[1]
        return [np.array((6.3, y + TOOTH_U0 + TOOTH_P * j + 3.8, SZ[1] - 0.95)) for j in range(TOOTH_N)] + [np.array((-6.0, y + u, SZ[1] + 0.05)) for u in range(40, 96, 5)]

    def peg_(th):
        y = pin_s(th)[1] + PEG_U
        return [np.array((x, y + dy, SZ[1] + PEG_H + 2.6)) for x in (-2.0, 2.0) for dy in (-2.0, 2.0)]

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n != "뒤판"]
    eye = X.model_eye((0.6, 1.9, 6.2), (0.3, 1.75, 0.0), (10.0, 130.0, 15.0), 50.0)
    return X.seen({"크랭크 바퀴": wheel_, "연결 막대": rod_, "톱": teeth_, "고무줄 거는 곳": peg_}, solids, [float(v) for v in range(0, 360, 30)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_AX, H_G, H_U, *H_PN]
    ths = [float(v) for v in range(0, 360, 2)]
    fp = panel_plan()
    low = min(OO[1] - RD, min(pin_p(t)[1] for t in ths) - 8.0, OO[1] - R - BOSS_R) - K.BASE_TOP
    rows.add("자리: 꼬치가 뒤판 구멍에, 본판 구멍 둘레 살, 움직이는 것은 바닥판 윗면에서 15 mm 이상 위, 본판은 한 조각이고 출력판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and all(fp.contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes()) and low >= 15.9
             and fp.geom_type == "Polygon" and PAN_NECK - OO[1] <= K.BED - 6,
             f"축 {H_AX}, 안내 {H_G}, {H_U}, 본판 {', '.join(H_PN)}. 움직이는 것 가장 낮은 곳이 바닥판 위 {low:.1f} mm. 본판 가로 {2 * PAN_X:g}, 세로 {PAN_NECK - OO[1]:g} mm, 위 끝은 뒤판보다 {PAN_NECK - K.BOARD_Y[1]:g} mm 높음")
    ys = [pin_s(t)[1] for t in ths]
    ln = max(abs(math.dist(pin_p(t), pin_s(t)) - L) for t in ths)
    rows.add("요점: 바퀴가 돌면 연결 막대가 톱 아래 핀을 가운데 선에서 곧게 오르내림(크랭크 반지름의 두 배)", ln < 1e-9 and abs(max(ys) - min(ys) - 2 * R) < 0.01,
             f"아래 핀 높이 {min(ys):.1f}에서 {max(ys):.1f} mm, 연결 막대 기울기 {max(abs(link_deg(t) - 90) for t in ths):.1f}도까지")
    bl = [band_len(t) for t in ths]
    rows.add("요점: 고무줄이 늘 당기고(눌러 편 길이보다 6 mm 이상 김) 늘었다 줄었다 함, 눌러 편 길이의 2.5배 아래", min(bl) >= BAND_FREE + 6.0 - 1e-6 and max(bl) <= 2.5 * BAND_FREE,
             f"걸이 사이 {min(bl):.1f}에서 {max(bl):.1f} mm(눌러 편 {BAND_FREE:g}의 {min(bl) / BAND_FREE:.2f}에서 {max(bl) / BAND_FREE:.2f}배). 당김은 어림으로 {BAND_N[0]:g}에서 {BAND_N[1]:g} 뉴턴, 늘어난 데 모인 에너지 약 {BAND_N[1] * (max(bl) - BAND_FREE) / 2000:.3f} 줄")
    wall = SLOT_U0 - SLOT_W / 2 - K.FIT_D / 2
    rows.add("톱의 홈: 안내 꼬치 둘이 늘 제 홈 안이고 끝에 안 닿음, 핀 구멍과 살 2 mm 이상, 홈 옆 살 2 mm 이상, 홈 폭은 손가락이 못 드는 폭",
             all(SLOT_U0 + 0.29 <= Y_G - y <= SLOT_U1 - 0.29 and UP_U0 + 0.29 <= Y_U - y <= UP_U1 - 0.29 for y in ys) and wall >= K.MIN_WALL and BHW_LO - SLOT_WF / 2 >= K.MIN_WALL and SLOT_WF < 9.0
             and UP_U0 - SLOT_U1 - SLOT_WF >= K.MIN_WALL and PEG_U - PEG_D / 2 - UP_U1 - SLOT_WF / 2 >= K.MIN_WALL,
             f"아래 홈 {SLOT_U0:.1f}에서 {SLOT_U1:.1f}, 위 홈 {UP_U0:.1f}에서 {UP_U1:.1f}, 폭 뒤 {SLOT_W:.1f} 앞 {SLOT_WF:.1f}, 핀 구멍과 살 {wall:.1f}, 홈 옆 살 {BHW_LO - SLOT_WF / 2:.1f} mm 이상")
    rows.add("곧은 안내: 마개가 톱 너비 안이고 늘 톱 앞에 겹침, 선반은 톱 옆에서 16 mm 넘게 떨어짐, 본판 위쪽은 톱 옆 손가락 자리까지 덮음",
             CAP_R <= BHW and TAB_IN - BHW >= 16.9 and ARM_X >= BHW + 16.0 and Y_U - Y_G >= 30.0,
             f"마개 반지름 {CAP_R:g}, 톱 반폭 {BHW:g}, 선반 안쪽 끝까지 {TAB_IN - BHW:g}, 위 팔 반폭 {ARM_X:g}, 안내 꼬치 사이 {Y_U - Y_G:g} mm")
    y_lo, y_hi = min(ys), max(ys)
    gaps = {"연결 막대 위 끝과 선반": TAB[0] - (y_hi + 8.0), "톱 못과 위 마개": y_lo + PEG_U - PEG_HD / 2 - (Y_U + CAP_R),
            "톱 위 끝과 위 걸이 못": Y_A - AN_HD / 2 - (y_hi + B_TOP), "크랭크 돌기와 톱 아래 끝": min(pin_s(t)[1] - B_LO - (pin_p(t)[1] + BOSS_R) for t in ths)}
    rows.add("움직이는 것의 돌출부가 선반, 마개, 못에 다가가도 손가락(가는 12 mm)이 눌리는 틈까지 안 좁아짐(12 mm 이상)", min(gaps.values()) >= 12.0,
             ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items()))
    rows.add("바퀴 아래 절반 둘레는 본판에 안 가려 손가락으로 밀 수 있고, 바퀴 밑과 바닥판 사이 15 mm 이상", panel_plan().bounds[1] >= OO[1] - 1e-6 and OO[1] - RD - K.BASE_TOP >= 15.9,
             f"드러난 둘레는 축 아래 반원(반지름 {RD:g}), 바퀴 앞면이 뒤판에서 {DZ[1]:g} mm, 바닥판과 틈 {OO[1] - RD - K.BASE_TOP:.1f} mm")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 2), "pin_nip().run(0, 1)"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(바퀴 돌리기와 톱 막대 밀기): 뒤판, 바닥판, 본판, 선반, 마개, 꼬치, 고리, 못, 바퀴와 돌기, 톱, 연결 막대")
    rows.pinch(pin_nip().merge([J["pin_nip().run(0, 1)"]]), f"손가락 끼임, 핀으로 이어진 톱 막대와 연결 막대(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    top, slow = side_push()
    F_cap = cap_pull()
    rows.stress(stress_rows(), note=f"톱 위 못을 옆으로 밀면 위 꼬치 {top:.0f}, 아래 꼬치 {slow:.0f} 뉴턴. 톱을 앞으로 당기면 마개 하나가 받음: 위 못에서 {F_cap:.0f}, 연결 막대 바로 위에서 {cap_moment()[1]:.0f} 뉴턴. 마개의 끼움이 이보다 약하면 마개가 빠짐(부러지지는 않음). 뒤로 밀면 0.6 mm 뒤의 본판이 받음")
    rows.pegs(anchors(), len(panel_holes()))
    rows.add(*X.hand_row(hand_table(), "손 힘(고무줄, 안내 마찰, 핀 마찰, 톱니에 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 바퀴와 뒤판 0.6, 바퀴와 톱 0.6, 본판과 톱 0.6, 톱과 마개 0.6, 톱과 연결 막대 0.6, 아래 안내 꼬치 끝은 톱 속, 바퀴와 본판 자리 0.8",
             DZ[0] >= 0.59 and SZ[0] - DZ[1] >= 0.59 and SZ[0] - PAN_Z >= 0.59 and CAP_Z[0] - SZ[1] >= 0.59 and LZ[0] - SZ[1] >= 0.59 and SZ[0] + 2.0 <= G_END <= SZ[1] - 1.0 and HOLE_R - RD >= 0.7,
             f"뒤판 {DZ[0]:.1f}, 톱 뒤 {SZ[0] - PAN_Z:.1f}, 마개 {CAP_Z[0] - SZ[1]:.1f}, 안내 꼬치 끝은 톱 뒷면에서 {G_END - SZ[0]:.1f} 들어가고 앞면에서 {SZ[1] - G_END:.1f} 남음, 자리 {HOLE_R - RD:.1f} mm")
    m = movers(ASM)
    z = (0.0, 0.0, 1.0)
    order = [("본판", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PN),
             ("위 안내 꼬치", S0["위 안내 꼬치"], z, 40.0), ("톱 안내 꼬치", S0["톱 안내 꼬치"], z, 30.0), ("바퀴 축 꼬치", S0["바퀴 축 꼬치"], z, 30.0),
             ("바퀴와 크랭크 핀", m["돌림 바퀴"] + m["크랭크 핀"], z, 35.0), ("축 고리", S0["축 고리"], z, 30.0), ("톱 막대와 핀", m["톱 막대"] + m["톱 핀"], z, 30.0),
             ("위 마개", S0["위 마개"], z, 20.0), ("연결 막대", m["연결 막대"], z, 20.0), ("크랭크 고리", m["크랭크 고리"], z, 10.0), ("톱 핀 고리", m["톱 핀 고리"], z, 10.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = [float(p["make"]().volume()) / 1000 for p in PARTS]
    rows.add("출력물 하나의 부피 300 세제곱 센티미터 아래", max(vols) < 300, ", ".join(f"{p['file']} {v_:.0f}" for p, v_ in zip(PARTS, vols)))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and CP_Z[1] >= QZ[1] and SP_Z[1] >= QZ[1] and SP_Z[0] - SZ[0] >= 2.0 and SZ[1] - SP_Z[0] >= 5.0
              and CAP_Z[0] + 5.0 <= U_END <= CAP_Z[0] + CAP_HOLE and SZ[0] + 2.0 <= G_END and Z_STEP - SZ[0] >= 2.0 and PN_END <= PAN_Z and AX_END <= DZ[1] and CB_Z + 2.0 <= AX_END and RINGS == {2: 3})
    rows.add("꼬치 길이 5 mm 단위와 10 이상, 핀이 고리까지 닿고 톱에 5 mm 넘게 듦, 마개에 5 mm 넘게 물리고 끝이 마개 속", ok_len,
             f"{CUT_TXT}. 마개 물림 {U_END - CAP_Z[0]:.1f}, 톱 핀 깊이 {SZ[1] - SP_Z[0]:.1f}, 고리 2 mm 3개")
    used = {}
    for t_ in T:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_.split("로 잘라요")[-1]):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    cut = {int(x_): int(y_) for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", T[0].split("로 잘라요")[0])}
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and cut == want == used and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 자르는 꼬치 길이와 개수, 꽂는 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {cut} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(panel=("#e2e8f0", "#64748b"), ledge=("#d9b98a", "#7c5a2b"), cap=("#a8a29e", "#44403c"), wheel=("#94a3b8", "#334155"), saw=("#93c5fd", "#1e40af"), rod=("#fca5a5", "#991b1b"))
STICK = ("#c8a165", "#6b4f2a")


def front(th):
    p, s = pin_p(th), pin_s(th)
    y = s[1]
    return dict(panel=panel_plan().difference(unary_union([K.fit_hole(*c) for c in panel_holes()])),
                wheel=move(circ(RD, n=192).difference(circ(CB_R)), *OO), marks=move(wheel_marks(), *OO, deg=th), boss=circ(BOSS_R, p),
                ledge=ledge_plan(), lines=table_lines(), cap=circ(CAP_R, K.hole(H_U)),
                saw=move(saw_plan_local(), 0.0, y), teeth=move(teeth_plan(), 0.0, y), peg=circ(PEG_HD / 2, (0.0, y + PEG_U)),
                rod=move(rod_plan_local(), *p, deg=link_deg(th)), rings=unary_union([circ(K.RING_OD / 2, p), circ(K.RING_OD / 2, s)]),
                anchor=circ(AN_HD / 2, (0.0, Y_A)))


def band_plan(th):
    y0 = pin_s(th)[1] + PEG_U
    return unary_union([box(x - 0.9, y0, x + 0.9, Y_A) for x in (-AN_D / 2 - 0.3, AN_D / 2 + 0.3)])


def draw_mech(f, th, alpha=1.0):
    g = front(th)
    f.path(g["panel"], *COL["panel"], 1.0)
    f.path(g["ledge"], *COL["ledge"], 1.0)
    f.path(g["lines"], "#7c5a2b", "#7c5a2b", 0.4)
    f.path(g["wheel"], *COL["wheel"], 1.0)
    f.path(g["marks"], "#64748b", "#475569", 0.5)
    f.path(g["boss"], "#cbd5e1", "#334155", 0.8)
    f.path(g["saw"], *COL["saw"], 1.1)
    f.path(g["teeth"], "#1e40af", "none", 0)
    f.path(g["cap"], *COL["cap"], 0.9)
    f.path(band_plan(th), "#ea580c", "#9a3412", 0.4)
    f.path(g["peg"], "#fde68a", "#b45309", 0.9)
    f.path(g["anchor"], "#fde68a", "#b45309", 0.9)
    f.path(g["rod"], *COL["rod"], 1.0, 0.92)
    f.path(g["rings"], "#99d6cc", "#0f766e", 0.9)
    for c in (pin_p(th), pin_s(th)):
        f.path(circ(K.SKEWER_D / 2, c), *STICK, 0.8)
    for h in H_PN:
        f.path(circ(K.SKEWER_D / 2, K.hole(h)), *STICK, 0.8)
    f.path(circ(K.SKEWER_D / 2, OO), *STICK, 0.8)


def draw_assembly():
    f = K.Fig(1500, 1240)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "가는 선은 바퀴가 90도 돌아 톱이 가장 높을 때예요. 바퀴를 돌리면 톱이 오르내리고 고무줄이 늘었다 줄었다 해요.", "s", "start", px=True)
    f.at(750, 1170, 4.3)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    draw_mech(f, ASM)
    for i, c in enumerate(K.COLS):
        f.text(K.X0 + K.PITCH * i, K.BOARD_Y[1] + 2.2, c, "n")
    q = front(90.0)
    for k in ("saw", "rod"):
        f.path(q[k], "none", "#334155", 0.7)
    f.arc_arrow(OO[0], OO[1], 31.0, 205, 265)
    s = pin_s(ASM)
    p = pin_p(ASM)
    f.label(5.0, Y_A + 3, 128, 238, "위 팔의 걸이 못", "start", "s")
    f.label(6.3, 205.0, 128, 212, "고무줄(원본의 용수철)", "start", "s")
    y_teeth = s[1] + TOOTH_U0 + TOOTH_P * 7 + 3.8
    f.label(5.0, s[1] + PEG_U, 128, 188, "톱의 걸이 못", "start", "s")
    f.label(4.0, Y_U, 128, 160, "위 안내 꼬치와 마개", "start", "s")
    f.label(38.0, 137.5, 128, 136, "자를 나무", "start", "s")
    f.label(40.0, 128.0, 128, 114, "작업대 선반", "start", "s")
    f.label(2.0, Y_G, 128, 92, "아래 안내 꼬치(톱 속에 숨음)", "start", "s")
    f.label(p[0], p[1] - 2, 128, 62, "크랭크 핀", "start", "s")
    f.label(20.0, 36.0, 128, 30, "크랭크 바퀴", "start", "s")
    f.label(-7.0, s[1] + 90.0, -128, 196, "톱 막대", "end", "s")
    f.label(6.4, y_teeth, 128, 172, "새긴 톱니", "start", "s")
    f.label(-40.0, 78.0, -128, 78, "본판", "end", "s")
    f.label(-1.0, (p[1] + s[1]) / 2, -128, 106, "연결 막대", "end", "s")
    f.label(-19.0, 33.0, -128, 34, "둘레를 밀어 돌려요", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1250)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(panel=(300, 590, 4.6), cap=(860, 420, 8.0), saw=(1300, 520, 5.0), wheel=(700, 830, 5.0), rod=(1020, 830, 5.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1170, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.", "멈춤 고리: 2 mm 3개.   더 살 것: 고무줄 1개(눌러 편 길이 2.5 cm 안팎)."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _wrap(text, n):
    out, cur = [], ""
    for w in text.split(" "):
        if cur and len(cur) + 1 + len(w) > n:
            out.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    return [*out, cur]


def draw_steps():
    """본판이 뒤판 위로 올라가므로 공통 단계 그림 대신 뒤판 전체와 위 팔까지 그리는 칸 일곱"""
    Tx = GUIDE["steps"]
    g = front(ASM)
    saw = g["saw"].union(g["peg"])
    wheel = g["wheel"].difference(g["marks"])
    parts = [[g["panel"], g["ledge"]], [], [wheel, g["boss"]], [saw], [g["cap"]], [g["rod"], g["rings"]], [band_plan(ASM)]]
    sticks = [H_PN, [H_U, H_G], [H_AX], [], [], [], []]
    W, pw, ph = 1480, 355, 555
    f = K.Fig(W, 50 + 2 * (ph + 12) + 10)
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서(주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 것, 갈색 점 = 이번에 꽂는 꼬치)", "h", "start", px=True)
    old, done = [], []
    for k, cap in enumerate(Tx):
        x0, y0 = 12 + (k % 4) * (pw + 12), 44 + (k // 4) * (ph + 12)
        f.raw(f'<rect x="{x0}" y="{y0}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{x0 + 18}" cy="{y0 + 17}" r="11" fill="#2563eb"/><text x="{x0 + 18}" y="{y0 + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        f.at(x0 + pw / 2, y0 + 400, 1.46)
        f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
        for c in K.all_holes():
            f.path(Point(*c).buffer(K.FIT_D / 2, 8), "#fff8ec", "#b08d5c", 0.4)
        for gg in old:
            f.path(gg, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for gg in parts[k]:
            f.printed(gg, 0.95)
        for h in done:
            f.path(circ(K.SKEWER_D / 2, K.hole(h)), "#e7d6b8", "#a08660", 0.6)
        for h in sticks[k]:
            c = K.hole(h)
            f.path(circ(K.SKEWER_D / 2 + 0.6, c), *STICK, 0.8)
            dx = -11 if c[0] < 0 else 11 if c[0] > 0 else 0
            f.text(c[0] + dx, c[1] - 2 if dx else c[1] + 5, h, "hn")
        if k == 6:
            f.arc_arrow(OO[0], OO[1], 32.0, 205, 265)
        old += parts[k]
        done += sticks[k]
        for i, line in enumerate(_wrap(cap, 31)):
            f.raw(f'<text x="{x0 + 10}" y="{y0 + 428 + 15.5 * i:.1f}" font-size="12" fill="#16202e">{line}</text>')
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=24, el=12), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(SK_PN, h, S_[f"본 꼬치 {h}"]) for h in H_PN)]),
        dict(text=T[1], add=[sk_(SK_U, H_U, S_["위 안내 꼬치"]), sk_(SK_G, H_G, S_["톱 안내 꼬치"])]),
        dict(text=T[2], add=[sk_(SK_AX, H_AX, S_["바퀴 축 꼬치"]), pr("wheel", m["돌림 바퀴"]), sk_(SK_CP, "돌림 바퀴", m["크랭크 핀"]), rg(S_["축 고리"])]),
        dict(text=T[3], add=[sk_(SK_SP, "톱 막대", m["톱 핀"]), pr("saw", m["톱 막대"])]),
        dict(text=T[4], add=[pr("cap", S_["위 마개"])]),
        dict(text=T[5], add=[pr("rod", m["연결 막대"]), rg(m["크랭크 고리"]), rg(m["톱 핀 고리"])]),
        dict(text=T[6], add=[dict(kind="buy", label="고무줄", solid=K.prism(band_plan(ASM), SZ[1] + 1.5, SZ[1] + 3.5))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
