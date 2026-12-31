# 346 탁자형 기관 — 출력만으로 만들기
# 탁자 밑 축의 앞뒤 크랭크 원판 둘(한 몸처럼 함께 돎)을 연결 막대 둘이 십자머리 핀의 양 끝에 잇는다. 앞 크랭크 핀이 손잡이.
# 십자머리(피스톤 막대, 피스톤과 한 막대)는 앞뒤 두 판 사이의 홈 속에서만 움직이므로 곧게 오르내리고, 핀만 6 mm 좁은 틈으로 앞뒤에 나온다.
# 원본(src/mm507/models/m346.ts, docs/mm507-sheets/346.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 크랭크 각은 반시계가 +, 0도는 크랭크 핀이 오른쪽.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 346
NAME = "탁자형 기관"
MODEL = "m346"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_FR = ["F2", "F4", "F6", "F9", "F12", "F14", "P2", "P4", "P6", "P9", "P12", "P14"]      # 두 판과 받침 통을 뒤판에 거는 꼬치
CC = (0.0, 60.0)                                       # 크랭크 축(뒤판에 꼬치를 꽂지 않음: 두 판의 큰 구멍이 받침)
R = 18.0                                               # 크랭크 반지름
L = 75.0                                               # 연결 막대의 두 핀 사이
RD_F, RD_B = 24.0, 40.0                                # 앞, 뒤 크랭크 원판(뒤를 크게 해서 앞 원판과 틀에 덜 가리고 테가 보임)
JR = 7.0                                               # 굴대(원판과 한 몸) 반지름
BORE = 14.4                                            # 두 판의 굴대 구멍
DR, DF = 6.0, 5.0                                      # 굴대 끝 D 모양: 반지름, 납작한 면까지(두 원판의 방향이 하나로 정해짐)

# 십자머리(핀이 원점)
BAR_HW, BAR_LO, BAR_HI = 5.0, 30.0, 6.0                # 막대 반폭, 핀에서 아래 끝, 위 끝
PIS_H = 10.0                                           # 아래 끝의 피스톤(홈 두 줄)
CAP_R = 6.0                                            # 십자머리 단추: 연결 막대 눈(6.5)보다 작아야 막대와 사이에 손가락이 안 낌

# 틀(앞에서 본 것)
LEG_X0, LEG_X1 = 44.0, 56.0
TAB0, TAB1 = 76.0, 84.0                                # 탁자 윗판
HANG_HW = 10.0                                         # 굴대를 받는 가운데 걸이
CYL_HW, CYL_FL, CYL_TOP = 20.0, 23.0, 140.0            # 실린더 몸 반폭, 테 반폭, 위 끝
BR0, BR1 = 134.0, 146.0                                # 위 가로대
GUIDE_HW, FR_TOP = 11.0, 165.0                         # 홈 안내 반폭, 틀 위 끝
POST_TOP = 156.0
GR_HW, GR_Y0, GR_Y1 = 5.3, 85.0, 161.0                 # 두 판 사이의 홈
SL_HW, SL_Y0, SL_Y1 = 3.0, 90.0, 159.0                 # 앞뒤 판의 좁은 틈(지름 10 손가락이 못 듦)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_RB0, Z_RB1 = 2.2, 6.4                                # 뒤 연결 막대
Z_A0, Z_A1 = 9.2, 14.0                                 # 뒤 원판
Z_ABOSS = 15.4                                         # 뒤 원판 앞의 통
Z_F0, Z_F1 = 15.6, 24.6                                # 두 판(가운데 20.1 에서 맞닿음)
Z_MID = (Z_F0 + Z_F1) / 2
SKIN_T = 2.0
Z_BAR0, Z_BAR1 = 17.7, 22.5                            # 십자머리 막대
Z_WA0, Z_WA1 = 24.65, 26.05                            # 축 와셔
Z_B0, Z_B1 = 26.2, 31.2                                # 앞 원판
Z_BBOSS = 33.45                                        # 앞 원판의 핀 통
Z_WG0, Z_WG1 = 37.9, 39.9                              # 십자머리 단추(앞 연결 막대 앞의 마개, 핀에 꼭 낌)
Z_RF0, Z_RF1 = 33.6, 37.8                              # 앞 연결 막대

SK_FR, SK_X, SK_HAND, SK_BACK, SK_AX = 30, 40, 40, 15, 25
Z_X0 = 0.1                                             # 십자머리 핀의 뒤 끝
Z_BP0 = 0.1                                            # 뒤 크랭크 핀의 뒤 끝
Z_HP0 = 26.2                                           # 손잡이 꼬치의 뒤 끝(앞 원판 뒷면과 나란히)
Z_AX0 = 8.2                                            # 축 꼬치의 뒤 끝
Z_HEND = Z_HP0 + SK_HAND
Z_GRIP = Z_HEND - 8.0
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def rounded(x0, y0, x1, y1, r=1.5):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def dee(extra=0.0):
    """굴대 끝의 D 모양(납작한 면은 핀의 반대쪽)"""
    return circ(DR + extra, n=96).intersection(box(-DF - extra, -20, 20, 20))


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(th):
    """크랭크 각 th(도) → (크랭크 핀 P, 십자머리 핀 높이, 연결 막대 기울기 도: 반시계가 +)"""
    P = pol(R, th, CC)
    yc = P[1] + math.sqrt(L * L - (P[0] - CC[0]) ** 2)
    beta = math.atan2(P[0] - CC[0], yc - P[1]) / DEG
    return P, yc, beta


YC_LO, YC_HI = CC[1] + L - R, CC[1] + L + R
BETA_MAX = math.asin(R / L) / DEG
STROKE = YC_HI - YC_LO
POSES = [float(a) for a in range(0, 360, 15)]
ASM = 180.0                                            # 조립과 그림의 자세(원본 처음 자세: 크랭크 핀이 왼쪽)


# ═════════════════ 평면 윤곽 ═════════════════
def frame_outline():
    legs = [rounded(s * LEG_X0 if s > 0 else -LEG_X1, K.BASE_TOP, LEG_X1 if s > 0 else -LEG_X0, POST_TOP, 2.0) for s in (-1, 1)]
    table = box(-LEG_X1 + 2, TAB0, LEG_X1 - 2, TAB1)
    hang = unary_union([box(-HANG_HW, CC[1], HANG_HW, TAB0 + 1), circ(HANG_HW, CC, 96)])
    cylb = unary_union([box(-CYL_HW, TAB1 - 1, CYL_HW, CYL_TOP), box(-CYL_FL, TAB1 - 1, CYL_FL, TAB1 + 6), box(-CYL_FL, CYL_TOP - 6, CYL_FL, CYL_TOP)])
    braces = unary_union([box(-LEG_X0 - 1, BR0, -CYL_HW + 1, BR1), box(CYL_HW - 1, BR0, LEG_X0 + 1, BR1)])
    guide = unary_union([box(-GUIDE_HW, CYL_TOP - 1, GUIDE_HW, FR_TOP - GUIDE_HW), circ(GUIDE_HW, (0.0, FR_TOP - GUIDE_HW), 96)])
    return unary_union([*legs, table, hang, cylb, braces, guide])


def pegs_xy():
    return [K.hole(h) for h in H_FR]


def slit():
    return unary_union([box(-SL_HW, SL_Y0 + SL_HW, SL_HW, SL_Y1 - SL_HW), circ(SL_HW, (0.0, SL_Y0 + SL_HW)), circ(SL_HW, (0.0, SL_Y1 - SL_HW))])


def groove():
    return box(-GR_HW, GR_Y0, GR_HW, GR_Y1)


def plate_plan():
    """두 판의 바깥 모양(꼬치 구멍, 굴대 구멍, 좁은 틈)"""
    return frame_outline().difference(unary_union([*(K.fit_hole(*c) for c in pegs_xy()), circ(BORE / 2, CC, 96), slit()]))


def bar_outline():
    return rounded(-BAR_HW, -BAR_LO, BAR_HW, BAR_HI, 1.0)


def bar_plan():
    return bar_outline().difference(K.fit_hole())


def groove_lines():
    return unary_union([box(-BAR_HW - 1, -BAR_LO + h - 0.6, BAR_HW + 1, -BAR_LO + h + 0.6) for h in (3.0, 7.0)])


def wing_outline():
    return circ(CAP_R, n=96)


def wing_plan():
    return wing_outline().difference(K.fit_hole())


def rod_outline():
    """연결 막대(크랭크 핀이 원점, 십자머리 핀이 (0, L))"""
    return unary_union([K.stadium((0, 0), (0, L), 8.0), circ(6.5), circ(6.5, (0, L))])


def rod_plan():
    return rod_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, L)]))


def mark_b():
    """뒤 원판 테의 파인 자리 셋(앞 원판 바깥으로 보임)"""
    return unary_union([affinity.rotate(box(34.0, -2.5, 42.0, 2.5), a, origin=(0, 0)) for a in (90, 180, 270)])


def mark_f():
    """앞 원판의 오목한 무늬"""
    return unary_union([Polygon([pol(10.0, a + d) for d in range(-30, 31, 5)] + [pol(20.0, a + d) for d in range(30, -31, -5)]) for a in (90, 180, 270)])


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def back_asm():
    m = K.prism(plate_plan(), Z_F0, Z_MID)
    return m - K.prism(groove(), Z_F0 + SKIN_T, Z_MID + 1)


@lru_cache(None)
def front_asm():
    m = K.prism(plate_plan(), Z_MID, Z_F1)
    return m - K.prism(groove(), Z_MID - 1, Z_F1 - SKIN_T)


@lru_cache(None)
def spacer_local():
    """받침 통(가운데가 원점): 뒤판과 뒤 판 사이"""
    return K.prism(rounded(-6, -6, 6, 6, 2.0).difference(K.fit_hole()), 0.0, Z_F0)


@lru_cache(None)
def washer_local():
    return cyl(10.0, Z_WA0, Z_WA1, n=96) - cyl(BORE / 2, Z_WA0 - 1, Z_WA1 + 1, n=96)


@lru_cache(None)
def cap_local():
    """축 마개: 앞 원판의 D 구멍보다 큰 납작 고리(공용 멈춤 고리는 구멍 속으로 빠짐)"""
    return cyl(8.0, Z_B1 + 0.05, Z_B1 + 2.05, n=96) - cyl(K.RING_D / 2, Z_B1 - 1, Z_B1 + 4)


@lru_cache(None)
def disk_a_local():
    """뒤 원판 + 굴대 + D 끝(축이 원점, 핀은 (R, 0))"""
    m = K.prism(circ(RD_B, n=160).difference(mark_b()), Z_A0, Z_A1)
    m += cyl(9.0, Z_A1 - 0.01, Z_ABOSS, n=96) + cyl(6.0, Z_A1 - 0.01, Z_ABOSS, (R, 0.0))
    m += cyl(JR, Z_ABOSS - 0.01, Z_B0, n=128) + K.prism(dee(), Z_B0 - 0.01, Z_B1)
    return m - cyl(K.FIT_D / 2, -1, 60) - cyl(K.FIT_D / 2, -1, 60, (R, 0.0))


@lru_cache(None)
def disk_b_local():
    m = K.prism(circ(RD_F, n=160), Z_B0, Z_B1) + cyl(6.0, Z_B1 - 0.01, Z_BBOSS, (R, 0.0))
    m -= K.prism(dee(0.12), 0, 60) + cyl(K.FIT_D / 2, -1, 60, (R, 0.0))
    return m - K.prism(mark_f(), Z_B1 - 1.0, Z_B1 + 1)


@lru_cache(None)
def bar_local():
    return K.prism(bar_plan(), Z_BAR0, Z_BAR1) - K.prism(groove_lines(), Z_BAR1 - 0.8, Z_BAR1 + 1)


@lru_cache(None)
def wing_local():
    return K.prism(wing_plan(), Z_WG0, Z_WG1)


@lru_cache(None)
def rod_local(z0):
    return K.prism(rod_plan(), z0, z0 + (Z_RB1 - Z_RB0))


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in pegs_xy()])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "뒤 판": back_asm(), "앞 판": front_asm()}
    for h, c in zip(H_FR, pegs_xy()):
        d[f"받침 통 {h}"] = spacer_local().translate((c[0], c[1], 0))
        d[f"틀 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_FR)
    d["축 와셔"] = washer_local().translate((CC[0], CC[1], 0))
    return d


def movers(th):
    P, yc, beta = state(th)
    turn = lambda m: m.rotate((0, 0, th)).translate((CC[0], CC[1], 0))         # noqa: E731
    up = lambda m: m.translate((0.0, yc, 0.0))                                 # noqa: E731
    rod = lambda z: rod_local(z).rotate((0, 0, beta)).translate((P[0], P[1], 0))  # noqa: E731
    x = (0.0, 0.0)
    return {"뒤 원판": turn(disk_a_local()), "앞 원판": turn(disk_b_local()),
            "축 꼬치": sk(CC, Z_AX0, Z_AX0 + SK_AX), "축 마개": cap_local().translate((CC[0], CC[1], 0)),
            "뒤 핀 꼬치": sk(P, Z_BP0, Z_BP0 + SK_BACK), "뒤 핀 뒤 고리": ring(P, 0.1, 2.0), "뒤 핀 사이 고리": ring(P, Z_RB1 + 0.1, 2.0),
            "뒤 연결 막대": rod(Z_RB0), "앞 연결 막대": rod(Z_RF0),
            "손잡이 꼬치": sk(P, Z_HP0, Z_HEND), "손잡이 고리": ring(P, Z_RF1 + 0.1, 2.0),
            "십자머리": up(bar_local()), "십자머리 단추": up(wing_local()), "십자머리 핀": up(sk(x, Z_X0, Z_X0 + SK_X)),
            "십자 뒤 끝 고리": up(ring(x, 0.1, 2.0)), "십자 뒤 사이 고리 1": up(ring(x, Z_RB1 + 0.1, 4.0)), "십자 뒤 사이 고리 2": up(ring(x, Z_RB1 + 4.15, 4.0)),
            "십자 앞 사이 고리 1": up(ring(x, Z_F1 + 0.1, 4.0)), "십자 앞 사이 고리 2": up(ring(x, Z_F1 + 4.2, 4.0))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="346-front.stl", label="앞 판(탁자, 실린더, 홈 안내)", count=1, make=lambda: flat_make(front_asm().rotate((180, 0, 0))), pose="좁은 틈만 보이는 앞면을 바닥에 놓고 홈이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="346-back.stl", label="뒤 판(앞 판과 짝)", count=1, make=lambda: flat_make(back_asm()), pose="평평한 뒷면을 바닥에 놓고 홈이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="346-slide.stl", label="십자머리 막대(피스톤 막대, 피스톤과 한 몸)", count=1, make=lambda: flat_make(bar_local()), pose="홈 두 줄이 위로 가게 눕혀 뽑아요(서포트 없이). 눈에 띄는 색이 좋아요"),
    dict(file="346-button.stl", label="십자머리 단추", count=1, make=lambda: flat_make(wing_local()), pose=FLAT),
    dict(file="346-crank-back.stl", label="뒤 크랭크 원판(굴대와 한 몸)", count=1, make=lambda: flat_make(disk_a_local()), pose="원판을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이). 앞 원판과 다른 색이 좋아요"),
    dict(file="346-crank-front.stl", label="앞 크랭크 원판", count=1, make=lambda: flat_make(disk_b_local()), pose="평평한 뒷면을 바닥에 놓고 작은 통이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="346-rod.stl", label="연결 막대", count=2, make=lambda: flat_make(rod_local(Z_RB0)), pose=FLAT),
    dict(file="346-spacer.stl", label="받침 통(판과 뒤판 사이)", count=len(H_FR), make=lambda: flat_make(spacer_local()), pose="세워서 뽑아요(서포트 없이)"),
    dict(file="346-washer.stl", label="굴대 와셔(얇은 큰 고리)", count=1, make=lambda: flat_make(washer_local()), pose=FLAT),
    dict(file="346-cap.stl", label="축 마개(두꺼운 작은 고리)", count=1, make=lambda: flat_make(cap_local()), pose=FLAT),
]
SKEWERS = [
    dict(len=SK_X, count=1, use="십자머리 핀", at=["십자머리"]),
    dict(len=SK_HAND, count=1, use="앞 크랭크 핀 겸 손잡이", at=["앞 원판"]),
    dict(len=SK_FR, count=len(H_FR), use="두 판과 받침 통을 뒤판에", at=list(H_FR)),
    dict(len=SK_AX, count=1, use="두 원판을 잇는 축", at=["원판 가운데"]),
    dict(len=SK_BACK, count=1, use="뒤 크랭크 핀", at=["뒤 원판"]),
]
RINGS = {2: 4, 4: 4}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="손잡이를 돌리면 탁자 밑의 앞뒤 크랭크 원판 둘이 함께 돌아요. 두 원판의 핀에 건 연결 막대 둘은 왼쪽 오른쪽으로 기울며 십자머리 핀의 앞 끝과 뒤 끝을 밀고 당겨요. "
              "십자머리와 한 몸인 피스톤은 두 판 사이의 좁은 홈 속에만 있어서, 막대가 기울어도 곧게 위아래로만 움직여요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 뒤 크랭크 원판의 굴대를 뒤 판의 둥근 구멍에 뒤에서 앞으로 끼워요.",
        "뒤 판의 홈에 십자머리 막대를 홈 두 줄이 앞으로, 구멍이 위로 가게 눕혀 넣고 앞 판을 덮어요. 굴대에 와셔를 끼우고, 앞 원판을 굴대 끝의 납작한 면에 맞춰 끼워요. "
        f"{SK_AX} mm 꼬치 1개를 앞에서 가운데 구멍에 끝이 2 mm 남게 꽂고 축 마개를 끼워요.",
        f"{SK_X} mm 꼬치 1개에 2 mm 멈춤 고리, 연결 막대의 위 구멍, 4 mm 멈춤 고리 2개를 차례로 끼워요. {SK_BACK} mm 꼬치 1개에는 2 mm 멈춤 고리, 같은 연결 막대의 아래 구멍, 2 mm 멈춤 고리를 끼워요.",
        "두 꼬치를 함께 뒤에서 앞으로 밀어요. 긴 꼬치는 뒤 판의 좁은 틈, 막대의 구멍, 앞 판의 좁은 틈을 지나고, 짧은 꼬치는 뒤 원판의 옆 구멍에 앞면까지 꽂아요. 긴 꼬치 뒤 끝은 뒤에 끼운 멈춤 고리와 나란해요.",
        f"앞에 나온 긴 꼬치에 4 mm 멈춤 고리 2개를 끼워요. {SK_HAND} mm 꼬치 1개를 앞 원판의 작은 통 구멍에 원판 뒷면까지 꽂아요. 앞 연결 막대의 두 구멍을 두 꼬치에 끼운 뒤, 긴 꼬치에는 십자머리 단추를 꼭 끼우고 손잡이 꼬치에는 2 mm 멈춤 고리를 끼워요.",
        f"받침 통 {len(H_FR)}개를 뒤 판 뒤에 대고 뒤판의 {', '.join(H_FR)} 구멍 앞에 세워요. {SK_FR} mm 꼬치 {len(H_FR)}개를 앞에서 두 판과 받침 통을 지나 뒤판 뒷면까지 꽂아요. 틀 밑은 바닥판에 닿아요.",
        "앞으로 길게 나온 손잡이를 잡고 천천히 돌려요. 두 원판이 함께 도는지, 십자머리 단추가 좌우로 흔들리지 않고 곧게 오르내리는지 살펴봐요. 옆에서 보면 뒤 연결 막대도 똑같이 움직여요.",
    ],
    ask=["연결 막대는 왼쪽 오른쪽으로 기우는데 십자머리 단추는 왜 곧게만 움직일까요?",
         "크랭크와 연결 막대를 앞뒤에 하나씩 두면 하나만 둘 때보다 십자머리에 무엇이 좋을까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 김이 피스톤을 밀지만 여기서는 손잡이를 돌려 피스톤을 움직여요. 손잡이는 원본에 없어요.",
        "실린더는 속이 안 보이게 앞뒤 두 판으로 덮었어요. 피스톤은 판의 좁은 틈으로만 조금 보여요. 3D 모델처럼 속이 훤히 비치지 않아요.",
        "위가 열린 U 모양 홈 안내 대신 앞뒤 판 속의 홈이 안내해요. 손가락이 움직이는 막대와 안내 사이에 들어가지 못하게 하려는 거예요.",
        "십자머리와 피스톤 막대, 피스톤은 너비가 같은 막대 하나예요. 덮개와 누르개는 뺐어요.",
        "탁자 다리를 위로 늘이고 가로대를 더해 뒤판 높은 곳에도 걸었어요. 위쪽을 밀어도 뽑히지 않게 하려는 거예요.",
        f"크랭크는 팔 대신 둥근 원판이에요. 뒤 원판을 앞 원판보다 크게(지름 {2 * RD_B:g} mm와 {2 * RD_F:g} mm) 해서 앞에서도 뒤 원판의 테가 보여요.",
        f"크랭크 반지름은 {R:g} mm(모델 14), 연결 막대는 {L:g} mm(모델 85)예요. 오르내리는 높이는 {STROKE:g} mm(모델 28), 막대 기울기는 {BETA_MAX:.0f}도까지예요.",
        "탁자 밑 축은 뒤판에 꽂지 않고 두 판의 둥근 구멍이 받쳐요. 뒤 연결 막대가 축 뒤를 지나가야 하기 때문이에요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "두 판의 홈 속과 십자머리 막대의 옆면은 거스러미를 깨끗이 다듬어요. 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def load_n():
    """올리는 짐 N: 십자머리 묶음과 두 막대의 무게 + 1 N"""
    return (mass_g(bar_local()) + mass_g(wing_local()) + 2 * mass_g(rod_local(Z_RB0))) * G9 + 1.0


def drag(th):
    """오르내림 힘 1 N 이 만드는 홈의 걸림 N(마찰 1 일 때). 앞뒤 막대가 홈 가운데에서 거의 같은 거리라 앞뒤 비틀림은 차이만 남음"""
    beta = state(th)[2]
    off = abs((Z_RF0 + Z_RF1) / 2 - Z_MID - (Z_MID - (Z_RB0 + Z_RB1) / 2))
    one = max((Z_RF0 + Z_RF1) / 2 - Z_MID, Z_MID - (Z_RB0 + Z_RB1) / 2)
    # 한쪽 막대만 힘을 다 받는 가장 나쁜 경우까지: 앞뒤 비틀림을 위아래 길이 BAR_LO 로 받음
    return math.tan(abs(beta) * DEG) + 2.0 * max(off, one) / (BAR_LO + BAR_HI)


def hand_need(mu, slant):
    W, worst = load_n(), 0.0
    disks = (mass_g(disk_a_local()) + mass_g(disk_b_local())) * G9
    for th in np.arange(0.0, 360.0, 5.0):
        _, _, beta = state(th)
        dy = abs(state(th + 0.5)[1] - state(th - 0.5)[1]) / DEG              # mm / rad
        k = 1.0 - mu * drag(th)
        if k <= 0:
            return math.inf
        Q = W / k
        rod = Q / math.cos(beta * DEG)
        joint = mu * rod * K.TURN_D / 2 * 3.0                                # 두 핀 관절(비틀림까지 세 배)
        journal = mu * (rod + disks) * BORE / 2
        worst = max(worst, (Q * dy + joint + journal + disks * 0.5) / (R * math.cos(slant * DEG)))
    return worst


def mu_lock():
    return min(1.0 / drag(th) for th in np.arange(0.0, 360.0, 2.0))


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid_b, mid_f = (Z_RB0 + Z_RB1) / 2, (Z_RF0 + Z_RF1) / 2
    tube = math.pi * (2 * JR) ** 3 / 32 * (1 - (K.FIT_D / (2 * JR)) ** 4)
    out = [("십자머리 핀 뒤쪽(두 막대가 50 뉴턴을 나눠 받을 때)", X.skewer(H / 2, Z_BAR0 - mid_b, d, "외팔"), X.LIM_SK),
           ("십자머리 핀 앞쪽(같은 힘)", X.skewer(H / 2, mid_f - Z_BAR1, d, "외팔"), X.LIM_SK),
           ("뒤 크랭크 핀(같은 힘)", X.skewer(H / 2, Z_A0 - mid_b, d, "외팔"), X.LIM_SK),
           ("앞 크랭크 핀(같은 힘)", X.skewer(H / 2, mid_f - Z_BBOSS, d, "외팔"), X.LIM_SK),
           ("손잡이 꼬치(끝을 10 뉴턴으로 돌릴 때)", X.skewer(10.0, Z_GRIP - Z_BBOSS, d, "외팔"), X.LIM_SK),
           ("굴대 앞뒤 원판을 잇는 곳(원판 가장자리를 50 뉴턴으로 누를 때)", H * (Z_B1 - Z_F1) / tube, X.LIM_X),
           ("홈 안내 좁은 목(위 끝을 옆에서 50 뉴턴으로 밀 때)", H * (FR_TOP - CYL_TOP) / ((Z_F1 - Z_F0 - 5.0) * (2 * GUIDE_HW) ** 2 / 6), X.LIM_P),
           ("탁자 다리(가로대와 윗판 사이를 앞에서 10 뉴턴으로 누를 때)", 10.0 * (BR0 - TAB1) / 4 / ((LEG_X1 - LEG_X0) * (Z_F1 - Z_MID) ** 2 / 6), X.LIM_P),
           ("홈을 덮는 얇은 판(10 뉴턴으로 누를 때)", 10.0 * (2 * GR_HW) / 8 / (10.0 * SKIN_T ** 2 / 6), X.LIM_P),
           ("연결 막대 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * L / 4 / (8.0 * (Z_RB1 - Z_RB0) ** 2 / 6), X.LIM_P),
           ("연결 막대 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((13.0 - K.TURN_D) * (Z_RB1 - Z_RB0)), X.LIM_P),
           ("십자머리 막대의 핀 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((2 * BAR_HW - K.FIT_D) * (Z_BAR1 - Z_BAR0)), X.LIM_P)]
    return out


def pull():
    foot = unary_union([rounded(c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6, 2.0) for c in pegs_xy()])
    pts = {"틀 위 끝": [(0.0, FR_TOP, Z_F1)], "다리 위와 아래 모서리": [(s * LEG_X1, y, Z_F1) for s in (-1, 1) for y in (K.BASE_TOP, POST_TOP)],
           "손잡이 끝": [(*state(a)[0], Z_HEND) for a in (0, 90, 180, 270)]}
    return X.anchor_pull(foot, pegs_xy(), pts)


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝에서 도려내는 핀 둘레 반지름


def pinch_bodies(e):
    """뒤판은 모두의 뒤에 있는 평면이라 앞에서 본 윤곽에는 없고, 입체 확인(finger_solids)에는 넣음. 십자머리 막대는 판 속에 있어도 넣고, 못 드는지는 규칙과 입체 확인이 가림"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    holes = unary_union([slit(), circ(BORE / 2, CC, 96)])
    fr = frame_outline().difference(holes)
    return {"뒤 원판": ("W", fat(circ(RD_B, n=160).difference(mark_b())), Z_A1),
            "앞 원판": ("W", fat(circ(RD_F, n=160)), Z_B1),
            "손잡이(꼬치, 고리, 통)": ("W", fat(circ(6.0, (R, 0.0))), Z_HEND),
            "뒤 연결 막대": ("R", fat(rod_outline()), Z_RB1),
            "앞 연결 막대": ("R", fat(rod_outline()), Z_RF1),
            "십자머리 단추": ("S", fat(wing_outline()), Z_WG1),
            "십자머리 막대": ("S", fat(bar_outline()), Z_BAR1),
            "십자 핀 고리": ("S", fat(circ(K.RING_OD / 2)), Z_RF0),
            "틀": ("fix", fr.buffer(e, 8) if e else fr, Z_F1),
            "받침 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in pegs_xy()])), -K.BOARD_T + SK_FR),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


# 핀으로 이어진 짝: (몸 둘, 몸마다 제 좌표의 핀 자리)
PINNED = [(("뒤 연결 막대", (0.0, 0.0)), ("뒤 원판", (R, 0.0))),
          (("앞 연결 막대", (0.0, 0.0)), ("앞 원판", (R, 0.0))),
          (("앞 연결 막대", (0.0, 0.0)), ("뒤 원판", (R, 0.0))),
          (("뒤 연결 막대", (0.0, 0.0)), ("앞 원판", (R, 0.0))),
          (("앞 연결 막대", (0.0, L)), ("십자머리 막대", (0.0, 0.0))),
          (("뒤 연결 막대", (0.0, L)), ("십자머리 막대", (0.0, 0.0)))]


def pinch_skip():
    return {frozenset((a[0], b[0])): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for a, b in PINNED}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


def crank_path():
    def fn(t, e):
        P, yc, beta = state(t)
        return {"W": (t, CC), "R": (beta, P), "S": (0.0, (0.0, yc))}
    return X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름과 막대 길이로 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "핀과 홈의 놀음은 0.3 mm 안이라 윤곽 오차 0.3 mm 안에 듦"


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [crank_path()], skip=pinch_skip(), no_play={g: WHY_PLAY for g in "WRS"}, rules=True, confirm=X.no_finger(finger_solids))


@lru_cache(None)
def pin_pinch(i):
    (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        out = {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
        out = {n: v for n, v in out.items() if not v[1].is_empty}
        return out
    return X.Pinch(bodies, [crank_path()], no_play={g: WHY_PLAY for g in "WRS"}, rules=True, confirm=X.no_finger(finger_solids))


def live_pins():
    """도려내고도 두 몸이 다 남는 짝(다 없어지는 몸은 핀 둘레 11 안에 든 것)"""
    B = pinch_bodies(0.0)
    return [i for i, ((a, pa), (b, pb)) in enumerate(PINNED) if not B[a][1].difference(circ(PIN_R, pa)).is_empty and not B[b][1].difference(circ(PIN_R, pb)).is_empty]


# ═════════════════ 검사 ═════════════════
def seen():
    def front_disk(th):
        return [np.array([*pol(r, a + th, CC), Z_B1 + 0.05]) for a in range(30, 331, 20) for r in (8.0, 22.0)]

    def back_rim(th):
        return [np.array([*pol(RD_B - 1.5, a + th, CC), Z_A1 + 0.05]) for a in range(0, 360, 10)]

    def rod_(th):
        P, _, beta = state(th)
        return [np.array([*pol(s, 90 + beta, P), Z_RF1 + 0.05]) for s in np.arange(12.0, L - 10.0, 4.0)]

    def wing_(th):
        yc = state(th)[1]
        return [np.array([*pol(r_, a, (0.0, yc)), Z_WG1 + 0.05]) for r_ in (3.6, 5.2) for a in range(0, 360, 30)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((2.7, 2.4, 5.4), (0.0, 1.62, 0.27), (0.0, 100.0, 20.0), 64.0)
    return X.seen({"앞 크랭크": front_disk, "뒤 크랭크 테": back_rim, "앞 연결 막대": rod_, "십자머리": wing_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    pts = pegs_xy()
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in H_FR) and len(set(H_FR)) == len(H_FR)
             and all(plate_plan().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c).difference(K.fit_hole(*c))) for c in pts),
             f"틀 꼬치 {', '.join(H_FR)}. 크랭크 축은 가운데 높이 {CC[1]:g}(뒤판에 꽂지 않음), 틀 위 끝 {FR_TOP:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    fine = [float(a) for a in range(360)]
    st = [state(a) for a in fine]
    lens = max(abs(math.dist(P, (0.0, yc)) - L) for P, yc, _ in st)
    end = max(math.dist(pol(L, 90 + b, P), (0.0, yc)) for P, yc, b in st)
    ys = [yc for _, yc, _ in st]
    px = [P[0] for P, _, _ in st]
    rows.add("요점: 앞뒤 크랭크 핀은 좌우로 오가는데 십자머리 핀은 가운데 선에서만 곧게 오르내림, 오르내림이 크랭크 지름",
             lens < 1e-9 and end < 1e-9 and abs(max(ys) - min(ys) - STROKE) < 0.01 and max(px) - min(px) > 2 * R - 0.01,
             f"크랭크 핀 좌우 {max(px) - min(px):.1f} mm, 십자머리 좌우 놀음은 홈 틈 {GR_HW - BAR_HW:.1f} mm뿐, 오르내림 {STROKE:g} mm, 막대 기울기 {BETA_MAX:.1f}도까지")
    flat_a = dee().difference(dee(0.0))
    turned = [affinity.rotate(dee(), a, origin=(0, 0)).difference(dee(0.12)).area for a in (60, 120, 180, 240, 300)]
    rows.add("요점: 두 원판은 D 모양 굴대 끝으로 한 방향으로만 끼워져 같은 위상으로 함께 돎", min(turned) > 1.0 and flat_a.is_empty,
             f"앞 원판을 60도씩 돌려 끼우면 겹치는 넓이가 {min(turned):.1f} 제곱 mm 이상이라 안 들어감. 헐거움 한쪽 0.12 mm")
    over = min(min(yc + BAR_HI, GR_Y1) - (yc - BAR_LO) for yc in ys)
    rows.add("십자머리가 늘 홈 속, 좁은 틈은 지름 10 손가락보다 좁고 핀이 끝에 안 닿음, 피스톤이 틈으로 보임",
             min(ys) - BAR_LO >= GR_Y0 + 2 and max(ys) + BAR_HI <= GR_Y1 - 1 and 2 * SL_HW <= 7.0 and SL_Y0 + K.SKEWER_D / 2 <= min(ys) and max(ys) + K.SKEWER_D / 2 <= SL_Y1
             and min(ys) - BAR_LO + PIS_H >= SL_Y0 + 5 and over >= 25,
             f"막대 아래 끝 {min(ys) - BAR_LO:g}에서 {max(ys) - BAR_LO:g}, 위 끝 {max(ys) + BAR_HI:g}까지(홈 {GR_Y0:g}에서 {GR_Y1:g}). 틈 폭 {2 * SL_HW:g}, 홈에 잠긴 길이 {over:g} mm 이상")
    P90 = [state(float(a))[0] for a in POSES]
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t)}.items() if k not in ("손잡이 꼬치", "손잡이 고리")}
        g = X.finger_gap(state(t)[0], K.SKEWER_D / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", R >= 18 and Z_HEND >= Z_RF1 + 2.1 + X.FING_L and worst[0] >= X.FING_NEED,
             f"반지름 {R:g} mm, 고리 앞으로 {Z_HEND - Z_RF1 - 2.1:.1f} mm 나옴, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    del P90
    rows.add("안내가 안 잠김: 옆 힘과 앞뒤 비틀림의 걸림을 넣어 잠기는 마찰 계수가 0.847 넘음", mu_lock() >= X.LOCK_NEED,
             f"잠기기 시작하는 마찰 계수 {mu_lock():.2f}(2도마다, 한쪽 막대가 힘을 다 받는 가장 나쁜 경우)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기(십자머리에 1 뉴턴 짐)": need}))
    live = live_pins()
    pj = [f"pin_pinch({i}).run(0, 1)" for i in live]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 원판, 손잡이, 막대, 십자머리, 틀, 꼬치, 바닥판")
    for i, j in zip(live, pj):
        (a, _), (b, _) = PINNED[i]
        rows.pinch(pin_pinch(i).merge([J[j]]), f"손가락 끼임, 핀으로 이어진 {a}와 {b}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    gone = [f"{PINNED[i][0][0]}와 {PINNED[i][1][0]}" for i in range(len(PINNED)) if i not in live]
    rows.add("핀으로 이어진 짝 가운데 몸이 핀 둘레 11 mm 안에 다 드는 짝은 따로 셀 것이 없음", True, ", ".join(gone) or "없음")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 판을 누르는 힘은 10 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"십자머리 앞": X.first_stop(m["십자머리"], [S["앞 판"]], f), "십자머리 뒤": X.first_stop(m["십자머리"], [S["뒤 판"]], b_),
            "고리 뒤": X.first_stop(m["십자 앞 사이 고리 1"], [S["앞 판"]], b_),
            "뒤 원판 앞": X.first_stop(m["뒤 원판"], [S["뒤 판"]], f), "앞 원판 뒤": X.first_stop(m["앞 원판"], [S["축 와셔"]], b_), "앞 원판 앞": X.first_stop(m["앞 원판"], [m["축 마개"]], f),
            "뒤 막대 앞": X.first_stop(m["뒤 연결 막대"], [m["뒤 핀 사이 고리"], m["십자 뒤 사이 고리 1"]], f), "뒤 막대 뒤": X.first_stop(m["뒤 연결 막대"], [m["뒤 핀 뒤 고리"], m["십자 뒤 끝 고리"]], b_),
            "앞 막대 앞": X.first_stop(m["앞 연결 막대"], [m["손잡이 고리"], m["십자머리 단추"]], f), "앞 막대 뒤": X.first_stop(m["앞 연결 막대"], [m["앞 원판"], m["십자 앞 사이 고리 2"]], b_)}
    rows.add("안 빠짐: 판, 고리, 턱이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.8 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    a = movers(ASM)
    order = [("뒤 원판", a["뒤 원판"], back, 30), ("십자머리", a["십자머리"], z, 20), ("앞 판", S["앞 판"], z, 20), ("와셔", S["축 와셔"], z, 30), ("앞 원판", a["앞 원판"], z, 30),
             ("축 꼬치", a["축 꼬치"], z, 30), ("축 마개", a["축 마개"], z, 20)]
    behind = a["십자머리 핀"] + a["십자 뒤 끝 고리"] + a["뒤 연결 막대"] + a["십자 뒤 사이 고리 1"] + a["십자 뒤 사이 고리 2"] + a["뒤 핀 꼬치"] + a["뒤 핀 뒤 고리"] + a["뒤 핀 사이 고리"]
    order.append(("뒤 꼬치 묶음", behind, back, 45))
    for k in ("십자 앞 사이 고리 1", "십자 앞 사이 고리 2", "손잡이 꼬치", "앞 연결 막대", "손잡이 고리", "십자머리 단추"):
        order.append((k, a[k], z, 40))
    od = X.assembly([S["뒤 판"]], order)
    unit = S["뒤 판"]
    for u in order:
        unit = unit + u[1]
    board = [S["뒤판"], S["바닥판"], *(S[f"받침 통 {h}"] for h in H_FR)]
    od += X.assembly(board, [("틀 묶음", unit, z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 35) for h in H_FR)])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(책상에서 잇고 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_FR - K.BOARD_T <= Z_F1 and Z_X0 + SK_X >= Z_WG1 and Z_BP0 + SK_BACK >= Z_A1 and Z_BP0 + SK_BACK <= Z_ABOSS
              and Z_AX0 > Z_RB1 + 1.0 and Z_AX0 + SK_AX <= Z_RF0 and Z_AX0 + SK_AX >= Z_B1 + 2.0 and Z_ABOSS <= Z_F0 and Z_HEND <= 70)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 끝이 지나가는 막대와 판에 안 걸림", ok_len,
             f"{CUT_TXT}. 축 꼬치 {Z_AX0:g}에서 {Z_AX0 + SK_AX:g}(뒤 막대 앞면 {Z_RB1:g}, 앞 막대 뒷면 {Z_RF0:g}), 뒤 핀 끝 {Z_BP0 + SK_BACK:g}(뒤 판 뒷면 {Z_F0:g}), 손잡이 끝 {Z_HEND:g}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    body = [T[0].split("다듬어요.")[1], *T[1:]]
    used_ = sorted((int(x_), int(y_)) for t_ in body for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(H_FR)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#cbd5e1", "#475569"), "뒤원판": ("#86efac", "#166534"), "앞원판": ("#fdba74", "#9a3412"), "날개": ("#fde047", "#854d0e"),
       "피스톤": ("#ddd6fe", "#4c1d95"), "막대": ("#93c5fd", "#1e40af")}


def front(th):
    """앞에서 본 모양"""
    P, yc, beta = state(th)
    turn = lambda g: affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *CC)      # noqa: E731
    up = lambda g: affinity.translate(g, 0.0, yc)                                        # noqa: E731
    fr = plate_plan().difference(circ(BORE / 2, CC))
    return {"뒤원판": turn(circ(RD_B, n=160).difference(mark_b()).difference(K.fit_hole())),
            "틀": fr, "앞원판": turn(circ(RD_F, n=160).difference(dee(0.12))), "무늬": turn(mark_f()),
            "피스톤": up(bar_plan().difference(groove_lines())).intersection(slit()), "막대속": up(bar_plan()),
            "날개": up(wing_plan()), "막대": affinity.translate(affinity.rotate(rod_plan(), beta, origin=(0, 0)), *P)}


def draw_assembly():
    f = K.Fig(1520, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 돌리면 앞뒤 크랭크 원판이 함께 돌고, 연결 막대는 기울어도 십자머리는 곧게 오르내려요", "s", "start", px=True)
    s = 4.6
    f.at(590, 880, s)
    f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = 150.0
    g = front(th)
    P, yc, beta = state(th)
    for k, c in (("뒤원판", "뒤원판"), ("틀", "틀"), ("피스톤", "피스톤"), ("앞원판", "앞원판"), ("막대", "막대"), ("날개", "날개")):
        f.path(g[k], *COL[c], 1.0, 0.9)
        if k == "앞원판":
            f.path(g["무늬"], "none", COL[c][1], 0.8, 0.9)
    f.path(affinity.translate(bar_outline(), 0, yc), "none", "#4c1d95", 1.0, 0.8)
    for h in H_FR:
        c = K.hole(h)
        f.skewer_end(*c, name="")
        f.text(c[0] + (-9.0 if h[0] == "F" else 9.0), c[1] - 1.2, h, "hn", "end" if h[0] == "F" else "start")
    for c in (P, (0.0, yc), CC):
        f.skewer_end(*c, name="")
    f.arc_arrow(CC[0], CC[1], 45.0, 205, 250)
    f.line(-30.0, YC_LO, -30.0, YC_HI, "arr", True, True)
    f.label(P[0] - 1, P[1] + 1, -95, 72, "손잡이(앞 크랭크 핀)", "end")
    f.label(CC[0] + 10, CC[1] - 12, 72, 22, "앞 크랭크 원판", "start")
    f.label(CC[0] + 33, CC[1] + 6, 72, 52, "뒤 크랭크 원판(테)", "start")
    f.label(pol(45, 90 + beta, P)[0], pol(45, 90 + beta, P)[1], 72, 90, "연결 막대(앞뒤 둘)", "start")
    f.label(10, yc, 72, 150, "십자머리 단추", "start")
    f.label(0, SL_Y0 + 8, -95, 92, "좁은 틈 속 피스톤", "end")
    f.label(-GUIDE_HW + 2, FR_TOP - 8, -95, 162, "홈 안내", "end")
    f.label(-CYL_HW + 3, 120, -95, 120, "실린더", "end")
    f.label(-30, TAB0 + 6, -95, 100, "탁자", "end")
    f.text(1100, 70, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 5.6
    x0 = 1105
    rows_ = [("십자머리 핀", [(0.1, 2.1, "고리2"), (Z_RB0, Z_RB1, "막대"), (6.5, 14.55, "고리4 둘"), (Z_F0, Z_F1, "두 판"), (24.7, 32.8, "고리4 둘"), (Z_RF0, Z_RF1, "막대"), (Z_WG0, Z_WG1, "단추")], 150, (Z_X0, Z_X0 + SK_X)),
             ("크랭크 핀", [(0.1, 2.1, "고리2"), (Z_RB0, Z_RB1, "막대"), (6.5, 8.5, "고리2"), (Z_A0, Z_ABOSS, "뒤 원판"), (Z_B0, Z_BBOSS, "앞 원판"), (Z_RF0, Z_RF1, "막대"), (37.9, 39.9, "고리2")], 290, (Z_BP0, Z_BP0 + SK_BACK)),
             ("축", [(Z_A0, Z_ABOSS, "뒤 원판"), (Z_F0, Z_F1, "두 판"), (Z_WA0, Z_WA1, "와셔"), (Z_B0, Z_B1, "앞 원판"), (31.25, 33.25, "마개")], 430, (Z_AX0, Z_AX0 + SK_AX))]
    for nm, seg, y, length in rows_:
        f.raw(f'<text x="{x0}" y="{y - 32}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        f.raw(f'<rect x="{x0 + length[0] * k:.1f}" y="{y - 3}" width="{(length[1] - length[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        if nm == "크랭크 핀":
            f.raw(f'<rect x="{x0 + Z_HP0 * k:.1f}" y="{y - 3}" width="{SK_HAND * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 44
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"오르내림 {STROKE:g} mm, 크랭크 반지름 {R:g} mm, 연결 막대 {L:g} mm", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 4개, 4 mm 4개")):
        f.text(1100, 520 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1200)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"front": (240, 370, 2.8), "back": (640, 370, 2.8), "slide": (900, 250, 4.0), "button": (1100, 190, 4.0), "crank-back": (1100, 450, 3.0),
          "crank-front": (160, 850, 3.0), "rod": (420, 850, 3.2), "spacer": (640, 800, 4.5), "washer": (860, 800, 4.5), "cap": (1020, 800, 4.5)}
    more = {"front": [f"틈 폭 {2 * SL_HW:g}, 홈 폭 {2 * GR_HW:g}"], "back": [f"둥근 구멍 {BORE:g}"], "slide": [f"너비 {2 * BAR_HW:g}, 길이 {BAR_LO + BAR_HI:g}"], "button": [f"지름 {2 * CAP_R:g}"],
            "crank-back": [f"핀 구멍은 가운데에서 {R:g}", f"굴대 지름 {2 * JR:g}"], "crank-front": [f"지름 {2 * RD_F:g}"], "rod": [f"2개, 두 구멍 사이 {L:g}"], "spacer": [f"{len(H_FR)}개, 높이 {Z_F0:g}"], "washer": [f"두께 {Z_WA1 - Z_WA0:.1f}"], "cap": ["지름 16, 두께 2"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 1090, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개, 4 mm 4개.",
                      f"연결 막대 2개, 받침 통 {len(H_FR)}개를 뽑고 나머지는 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    P, yc, _ = state(ASM)
    fr, da, db, wg, rd, bar = q["틀"], q["뒤원판"], q["앞원판"], q["날개"], q["막대"], q["막대속"]
    ringat = lambda c: circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c))   # noqa: E731
    pins = [circ(K.SKEWER_D / 2, c) for c in (P, (0.0, yc))]
    steps = [
        dict(cap=T[0], new=[da], old=[fr]),
        dict(cap=T[1], new=[db, ringat(CC)], old=[fr, bar]),
        dict(cap=T[2], new=[rd, *pins], text=[(P[0] - 16, P[1], "뒤쪽")]),
        dict(cap=T[3], new=pins, old=[fr, db, rd]),
        dict(cap=T[4], new=[rd, wg, ringat(P)], old=[fr, db]),
        dict(cap=T[5], old=[fr, db, wg, rd], sk=H_FR),
        dict(cap=T[6], old=[fr, db, wg, rd], sk_old=H_FR, spin=[(CC[0], CC[1], 45.0, 205, 260)], arrows=[(-30, YC_LO, -30, YC_HI), (-30, YC_HI, -30, YC_LO)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 15), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=38, el=16), steps=[
        dict(text=T[0], add=[pr("back", S["뒤 판"]), pr("crank-back", m["뒤 원판"])]),
        dict(text=T[1], add=[pr("slide", m["십자머리"]), pr("front", S["앞 판"]), pr("washer", S["축 와셔"]), pr("crank-front", m["앞 원판"]), sk_(SK_AX, "축", m["축 꼬치"]), pr("cap", m["축 마개"])]),
        dict(text=T[2], add=[sk_(SK_X, "십자머리 핀", m["십자머리 핀"]), rg(2, m["십자 뒤 끝 고리"]), pr("rod", m["뒤 연결 막대"]), rg(4, m["십자 뒤 사이 고리 1"]), rg(4, m["십자 뒤 사이 고리 2"]),
                             sk_(SK_BACK, "뒤 핀", m["뒤 핀 꼬치"]), rg(2, m["뒤 핀 뒤 고리"]), rg(2, m["뒤 핀 사이 고리"])]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[rg(4, m["십자 앞 사이 고리 1"]), rg(4, m["십자 앞 사이 고리 2"]), sk_(SK_HAND, "손잡이", m["손잡이 꼬치"]), pr("rod", m["앞 연결 막대"]),
                             rg(2, m["손잡이 고리"]), pr("button", m["십자머리 단추"])]),
        dict(text=T[5], add=[*(pr("spacer", S[f"받침 통 {h}"]) for h in H_FR), *(sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR)]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
