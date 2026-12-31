# 335 고정식 빔 기관 평행 운동 — 출력만으로 만들기
# 빔(축 O)을 흔들면 빔 끝 E는 둥근 길을 가지만, 빔의 O·P 구간과 반지름 막대(고정점 G)가 뒤 링크 위의 한 점을 곧게 움직이고(와트 링크),
# 평행사변형(빔, 주 링크, 평행 막대, 뒤 링크)이 그 움직임을 5/3배로 키워 주 링크 아래 점 M(십자머리)을 곧게 오르내린다.
# 원본(src/mm507/models/m335.ts, kit/k335.ts, docs/mm507-sheets/335.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 빔 각은 반시계가 +(빔 왼쪽 끝 E가 내려감), 0도는 수평.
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

NO = 335
NAME = "고정식 빔 기관 평행 운동"
MODEL = "m335"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_G = "R12", "C7"                                  # 빔 축, 반지름 막대 고정점
H_LO, H_HI = "J9", "K15"                                # 아래 멈춤, 위 멈춤
H_FR = ["C12", "D11", "E4", "F1", "F2", "F3", "F4", "F10", "F11", "F12", "F13"]   # 안내틀 꼬치(높은 자를 손으로 밀어도 안 뽑히게 11개)
OO, GG, STL_, STH = K.hole(H_O), K.hole(H_G), K.hole(H_LO), K.hole(H_HI)
OP = 60.0                                               # 빔 축에서 뒤 링크 핀 P
OE = 100.0                                              # 빔 축에서 끝 핀 E
MN = OE - OP                                            # 평행 막대(40) = 빔의 P·E 사이
PN = OO[1] - GG[1]                                      # 주 링크와 뒤 링크 길이(50)
GN = OO[0] - GG[0] - OP                                 # 반지름 막대 길이(90)
KK = OE / OP                                            # 평행사변형이 키우는 배수
EX = OO[0] - OE                                         # M이 지나는 곧은 선의 x(빼기 30)
PHI_M = 13.0                                            # 흔드는 각(양쪽)
HAND_X = 30.0                                           # 손잡이 기둥(빔 좌표, 축 오른쪽)

# 빔
END_R = 9.0                                             # 끝 E 둘레
HUB_R = 8.0
TAIL_W = 9.0
TAIL_X = 39.0
EAR_W = abs(STH[1] - OO[1]) * math.cos(PHI_M * DEG) - abs(STH[0] - OO[0]) * math.sin(PHI_M * DEG) - K.SKEWER_D / 2 - 0.02   # 멈춤 꼬치에 닿는 반폭
EAR_X0, EAR_X1 = -84.0, -66.0                           # 위쪽 귀
LOW_W = abs(STL_[1] - OO[1]) * math.cos(PHI_M * DEG) - abs(STL_[0] - OO[0]) * math.sin(PHI_M * DEG) - K.SKEWER_D / 2 - 0.02      # 아래 멈춤 꼬치에 닿는 아래쪽 반폭
LOW_X0, LOW_X1 = -91.0, -74.0
# 막대
W_RB, R_EYE = 8.0, 6.0                                  # 반지름 막대, 평행 막대의 폭과 눈 반지름
W_MAIN, R_MAIN = 12.0, 7.0                              # 주 링크(넓다)
W_BACK = 8.0                                            # 뒤 링크(좁다)
R_N, R_M = 11.0, 9.0                                    # N 핀 둘레(세 막대)와 주 링크 M 끝의 큰 눈: 가위처럼 닫히는 자리를 없애 손가락이 덜 끼게
# 십자머리와 피스톤(M이 원점)
XH_HW, XH_HH = 9.0, 7.0
ROD_W = 7.0
PS_TOP, PS_H = -23.0, 12.0
GAP = 1.5                                               # 십자머리, 빔 끝과 곧은 자 사이
WALL_L, WALL_R = EX - XH_HW - GAP, EX + XH_HW + GAP     # 곧은 자의 오른쪽 면, 오른쪽 실린더 벽의 왼쪽 면
# 안내틀(앞에서 본 모양)
RUL_X0 = -86.0
BR_X0 = -47.0                                           # 반지름 막대가 지나는 곳은 오른쪽 가장자리만 남긴 좁은 다리(막대가 보이게)
BR_Y0, BR_Y1 = 55.0, 105.0
RUL_Y0, RUL_Y1 = 12.0, 168.0
CAP_Y0, CAP_Y1 = 12.0, 18.0
P_LO = (RUL_X0, RUL_Y0, WALL_L, BR_Y0)                   # 곧은 자의 아래 받침(반지름 막대 아래)
P_HI = (RUL_X0, BR_Y1, WALL_L, RUL_Y1)                   # 위 받침(반지름 막대 위)
P_R = (WALL_R, CAP_Y0, -4.0, 51.0)                      # 실린더 오른쪽 벽(평행 막대 아래)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.1, 7.1                                     # 첫째 층: 빔, 반지름 막대
Z20, Z21 = 9.2, 13.7                                    # 둘째 층: 주 링크, 뒤 링크
Z30, Z31 = 16.0, 20.5                                   # 셋째 층: 십자머리와 피스톤
Z40, Z41 = 23.0, 27.5                                   # 넷째 층: 평행 막대
ZW1 = 22.0                                              # 안내틀 앞면
ZR = 7.7                                                # 곧은 자 가운데의 뒷면(반지름 막대가 바로 뒤로 지나감)
Z_HUB = 16.0
RIB, SKIN_F = 3.0, 5.0                                   # 곧은 자 받침의 둘레 벽 두께, 앞판 두께
Z_HEND = 49.0
H_POST = 12.0
Z_P0 = 2.1                                              # 첫째 층에 꽂는 핀의 뒤 끝

SK_O, SK_G, SK_ST, SK_EP, SK_N, SK_M, SK_HA, SK_FR = 25, 20, 15, 15, 30, 20, 25, 30
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def mv(g, ang, c):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def bar(length, w, r, down=False, r2=None):
    """두 눈(원점과 length)이 있는 납작 막대. down: 아래로 뻗음"""
    p = (0.0, -length) if down else (length, 0.0)
    return unary_union([K.stadium((0, 0), p, w), circ(r), circ(r if r2 is None else r2, p)])


# ═════════════════ 움직임(닫힌 식) ═════════════════
def cross(c0, r0, c1, r1, near):
    dx, dy = c1[0] - c0[0], c1[1] - c0[1]
    d = math.hypot(dx, dy)
    a = (r0 * r0 - r1 * r1 + d * d) / (2 * d)
    h = math.sqrt(r0 * r0 - a * a)
    m = (c0[0] + a * dx / d, c0[1] + a * dy / d)
    return min([(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)], key=lambda q: math.dist(q, near))


def state(phi):
    """빔 각(도) → 핀 자리와 막대 각. 주 링크와 뒤 링크의 각은 곧게 아래가 0"""
    e = (-math.cos(phi * DEG), -math.sin(phi * DEG))
    E = (OO[0] + OE * e[0], OO[1] + OE * e[1])
    P = (OO[0] + OP * e[0], OO[1] + OP * e[1])
    N = cross(P, PN, GG, GN, (OO[0] - OP, GG[1]))
    M = (E[0] + N[0] - P[0], E[1] + N[1] - P[1])
    return dict(phi=phi, E=E, P=P, N=N, M=M, up=math.atan2(N[1] - P[1], N[0] - P[0]) / DEG + 90.0,
                rb=math.atan2(N[1] - GG[1], N[0] - GG[0]) / DEG)


POSES = [float(a) for a in np.linspace(-PHI_M, PHI_M, 14)]
MY_LO, MY_HI = state(PHI_M)["M"][1], state(-PHI_M)["M"][1]
STROKE = MY_HI - MY_LO


# ═════════════════ 평면 윤곽 ═════════════════
def beam_plan(holes=True):
    """빔(축 O가 원점, 끝 E는 왼쪽)"""
    body = Polygon([(-OE, -END_R), (0.0, -10.0), (TAIL_X - TAIL_W, -TAIL_W), (TAIL_X - TAIL_W, TAIL_W), (0.0, 10.0), (-OE, END_R)])
    ear = Polygon([(EAR_X0 - 8, 0.0), (EAR_X1 + 8, 0.0), (EAR_X1 + 8, 8.0), (EAR_X1, EAR_W), (EAR_X0, EAR_W), (EAR_X0 - 8, 8.0)])
    g = unary_union([body, ear, circ(END_R, (-OE, 0.0), 128), circ(11.0), circ(TAIL_W, (TAIL_X - TAIL_W, 0.0))])
    g = g.difference(box(LOW_X0, -20.0, LOW_X1, -LOW_W))       # 아래 멈춤 꼬치가 닿는 평평한 자리
    if not holes:
        return g
    return g.difference(unary_union([K.turn_hole(0, 0), K.fit_hole(-OP, 0), K.fit_hole(-OE, 0)]))


def rbar_plan():
    """반지름 막대(G가 원점, +x가 N)"""
    return bar(GN, W_RB, R_EYE, r2=R_N).difference(unary_union([K.turn_hole(0, 0), K.fit_hole(GN, 0)]))


def main_plan():
    """주 링크(E가 원점, 아래가 M). M 구멍은 핀이 꼭 끼는 구멍"""
    return bar(PN, W_MAIN, R_MAIN, True, R_M).difference(unary_union([K.turn_hole(0, 0), K.fit_hole(0, -PN)]))


def back_plan():
    """뒤 링크(P가 원점, 아래가 N)"""
    return bar(PN, W_BACK, R_EYE, True, R_N).difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, -PN)]))


def pbar_plan():
    """평행 막대(M이 원점, +x가 N)"""
    return bar(MN, W_RB, R_EYE, r2=R_N).difference(unary_union([K.turn_hole(0, 0), K.turn_hole(MN, 0)]))


def head_plan():
    """십자머리 + 피스톤 막대 + 피스톤(M이 원점)"""
    head = box(-XH_HW + 2, -XH_HH + 2, XH_HW - 2, XH_HH - 2).buffer(2.0, 8)
    rod = box(-ROD_W / 2, PS_TOP - 0.5, ROD_W / 2, -XH_HH + 1)
    pis = box(-XH_HW + 1.5, PS_TOP - PS_H + 1.5, XH_HW - 1.5, PS_TOP - 1.5).buffer(1.5, 8)
    return unary_union([head, rod, pis]).difference(K.turn_hole(0, 0))


def legs_plan():
    """안내틀에서 뒤판에 닿는 발: 곧은 자의 두 받침, 실린더 바닥, 오른쪽 벽"""
    return unary_union([box(*P_LO), box(*P_HI), box(*P_R), box(WALL_L - 0.1, CAP_Y0, WALL_R + 0.1, CAP_Y1)])


def ruler_plan():
    return unary_union([box(*P_LO), box(*P_HI), box(BR_X0, BR_Y0 - 0.1, WALL_L, BR_Y1 + 0.1)])


def guide_plan():
    return unary_union([legs_plan(), ruler_plan()])


def peg_xy():
    return [K.hole(h) for h in H_FR]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def beam_local():
    m = K.prism(beam_plan(), Z10, Z11)
    m += cyl(HUB_R, Z11 - 0.01, Z_HUB) - cyl(K.TURN_D / 2, 0, Z_HUB + 1)
    post = (HAND_X, 0.0)
    m += cyl(H_POST / 2, Z11 - 0.01, Z_HEND, post, 128)
    return m - cyl(K.FIT_D / 2, Z_HEND - SK_HA, Z_HEND + 1, post)


@lru_cache(None)
def rbar_local():
    return K.prism(rbar_plan(), Z10, Z11)


@lru_cache(None)
def main_local():
    return K.prism(main_plan(), Z20, Z21)


@lru_cache(None)
def back_local():
    return K.prism(back_plan(), Z20, Z21)


@lru_cache(None)
def head_local():
    return K.prism(head_plan(), Z30, Z31)


@lru_cache(None)
def pbar_local():
    return K.prism(pbar_plan(), Z40, Z41)


def rib_plan():
    """뒤판에 닿는 발의 뒤쪽 모양: 곧은 자 받침은 둘레 벽과 꼬치 둘레만 남겨 속을 비우고(재료 아끼기), 실린더 바닥과 오른쪽 벽은 통으로"""
    holes = unary_union([K.fit_hole(*c) for c in peg_xy()])
    ribs = [box(*p).difference(box(*p).buffer(-RIB, join_style=2)) for p in (P_LO, P_HI)]
    pads = [circ(K.FIT_D / 2 + 3.0, c).intersection(legs_plan()) for c in peg_xy()]
    solid = unary_union([box(*P_R), box(WALL_L - 0.1, CAP_Y0, WALL_R + 0.1, CAP_Y1)])
    return unary_union([*ribs, *pads, solid]).difference(holes)


@lru_cache(None)
def guide_asm():
    m = K.prism(rib_plan(), 0.0, ZW1) + K.prism(legs_plan(), ZW1 - SKIN_F, ZW1) + K.prism(ruler_plan(), ZW1 - SKIN_F, ZW1)
    m += K.prism(box(BR_X0, BR_Y0 - 0.1, WALL_L, BR_Y1 + 0.1), ZR, ZW1)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in peg_xy()]), -1.0, ZW1 + 1.0)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


@lru_cache(None)
def statics():
    holes = [OO, GG, STL_, STH, *peg_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "안내틀": guide_asm(),
         "빔 축 꼬치": board_sk(OO, SK_O), "빔 축 뒤 고리": ring(OO, 0.0), "빔 축 앞 고리": ring(OO, Z_HUB + 0.1),
         "고정점 꼬치": board_sk(GG, SK_G), "고정점 뒤 고리": ring(GG, 0.0), "고정점 앞 고리": ring(GG, Z11 + 0.15),
         "아래 멈춤 꼬치": board_sk(STL_, SK_ST), "위 멈춤 꼬치": board_sk(STH, SK_ST)}
    for h, c in zip(H_FR, peg_xy()):
        d[f"틀 꼬치 {h}"] = board_sk(c, SK_FR)
    return d


def place(m, ang, c):
    return m.rotate((0, 0, ang)).translate((c[0], c[1], 0))


def hand_at(phi):
    return (OO[0] + HAND_X * math.cos(phi * DEG), OO[1] + HAND_X * math.sin(phi * DEG))


def movers(phi):
    s = state(phi)
    E, P, N, M = (s[k] for k in "EPNM")
    hc = hand_at(phi)
    return {"빔": place(beam_local(), phi, OO), "손잡이 속심": sk(hc, Z_HEND - SK_HA, Z_HEND),
            "반지름 막대": place(rbar_local(), s["rb"], GG), "주 링크": place(main_local(), s["up"], E), "뒤 링크": place(back_local(), s["up"], P),
            "십자머리": place(head_local(), 0.0, M), "평행 막대": place(pbar_local(), phi, M),
            "E 핀": sk(E, Z_P0, Z_P0 + SK_EP), "P 핀": sk(P, Z_P0, Z_P0 + SK_EP), "N 핀": sk(N, Z_P0, Z_P0 + SK_N), "M 핀": sk(M, Z20, Z20 + SK_M),
            "E 핀 사이 고리": ring(E, Z11 + 0.05), "E 핀 앞 고리": ring(E, Z21 + 0.2),
            "P 핀 사이 고리": ring(P, Z11 + 0.05), "P 핀 앞 고리": ring(P, Z21 + 0.2),
            "N 핀 사이 고리": ring(N, Z11 + 0.05), "N 핀 긴 고리": ring(N, Z21 + 0.05, 4.0), "N 핀 둘째 긴 고리": ring(N, Z21 + 4.1, 4.0), "N 핀 앞 고리": ring(N, Z41 + 0.2),
            "M 핀 사이 고리": ring(M, Z21 + 0.1), "M 핀 둘째 사이 고리": ring(M, Z31 + 0.2), "M 핀 앞 고리": ring(M, Z41 + 0.2)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="335-beam.stl", label="빔(손잡이 기둥과 축 통이 한 몸)", count=1, make=lambda: flat_make(beam_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="335-rbar.stl", label="반지름 막대 G·N(가장 긴 막대)", count=1, make=lambda: flat_make(rbar_local()), pose=FLAT),
    dict(file="335-main.stl", label="주 링크 E·M(넓은 링크)", count=1, make=lambda: flat_make(main_local()), pose=FLAT),
    dict(file="335-back.stl", label="뒤 링크 P·N(좁은 링크)", count=1, make=lambda: flat_make(back_local()), pose=FLAT),
    dict(file="335-head.stl", label="십자머리(피스톤 막대와 피스톤이 한 몸)", count=1, make=lambda: flat_make(head_local()), pose=FLAT),
    dict(file="335-pbar.stl", label="평행 막대 M·N(짧은 막대)", count=1, make=lambda: flat_make(pbar_local()), pose=FLAT),
    dict(file="335-guide.stl", label="안내틀(곧은 자와 실린더가 한 몸)", count=1, make=lambda: flat_make(guide_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 받침 다리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use="빔 축 꼬치", at=[H_O]),
    dict(len=SK_G, count=1, use="반지름 막대 고정 꼬치", at=[H_G]),
    dict(len=SK_ST, count=2, use="멈춤 꼬치", at=[H_LO, H_HI]),
    dict(len=SK_EP, count=2, use="빔의 핀 꼬치", at=["E", "P"]),
    dict(len=SK_N, count=1, use="N 핀 꼬치", at=["N"]),
    dict(len=SK_M, count=1, use="십자머리 핀 꼬치", at=["M"]),
    dict(len=SK_HA, count=1, use="손잡이 속심 꼬치", at=["손잡이 기둥"]),
    dict(len=SK_FR, count=len(H_FR), use="안내틀 꼬치", at=list(H_FR)),
]
RINGS = {2: 13, 4: 2}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="빔 끝은 둥근 길을 가지만, 반지름 막대가 뒤 링크를 반대쪽에서 붙잡아 뒤 링크 위의 한 점이 곧게 움직여요. "
              "빔, 주 링크, 평행 막대, 뒤 링크가 늘 평행사변형이라 그 곧은 움직임이 커져서 주 링크 아래 끝(M)의 십자머리에 전해져요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. {H_O} 구멍에 {SK_O} mm, {H_G} 구멍에 {SK_G} mm 꼬치를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 1개씩 끼워 뒤판까지 밀어요. {H_LO} 구멍과 {H_HI} 구멍에는 {SK_ST} mm 꼬치를 1개씩 꽂아요.",
        f"책상에서 핀을 뒷면과 나란하게 심어요. 빔의 끝 구멍(E)과 가운데 구멍(P)에 {SK_EP} mm, 반지름 막대의 큰 눈 구멍(N)에 {SK_N} mm, 넓은 주 링크의 큰 눈 구멍(M)에 {SK_M} mm 꼬치를 꽂아요. {SK_HA} mm 꼬치는 손잡이 기둥에 끝까지 꽂아요.",
        f"빔을 {H_O} 꼬치에, 반지름 막대를 {H_G} 꼬치에 끼우고 앞에 2 mm 멈춤 고리를 1개씩 끼워요. E, P, N 핀에도 2 mm 멈춤 고리를 1개씩 끼워요.",
        "빔을 수평으로 잡고 주 링크를 E 핀에 걸어 아래로 늘어뜨려요. 좁은 뒤 링크는 작은 눈을 P 핀에, 큰 눈을 N 핀에 끼워요. E, P 앞에 2 mm 고리, N 핀에 4 mm 고리 2개, M 핀에 2 mm 고리 1개를 끼워요.",
        "M 핀에 십자머리를 끼워 피스톤이 아래로 늘어지게 하고 2 mm 멈춤 고리 1개를 끼워요.",
        "평행 막대의 작은 눈을 M 핀에, 큰 눈을 N 핀에 한꺼번에 끼우고 앞에 2 mm 멈춤 고리를 1개씩 끼워요.",
        f"안내틀의 곧은 자가 십자머리 왼쪽에, 실린더 벽이 피스톤 오른쪽에 오게 대고 {SK_FR} mm 꼬치 {len(H_FR)}개를 {', '.join(H_FR)} 구멍에 앞에서 꽂아요.",
        "오른쪽 손잡이 기둥을 잡고 천천히 올렸다 내렸다 해요. 십자머리와 곧은 자 사이 틈은 그대로인데, 빔 끝과의 틈은 벌어졌다 좁아졌다 해요.",
    ],
    ask=["곧은 자와 견주어 보면 빔 끝(E)과 십자머리(M)의 길은 어떻게 달라요? 왜 그럴까요?",
         "반지름 막대를 빼면 뒤 링크와 십자머리는 어떻게 될까요? 반지름 막대는 왜 빔과 반대쪽에서 올까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 피스톤이 빔을 흔들지만, 여기서는 빔의 오른쪽 손잡이를 손으로 흔들어요.",
        f"구멍 격자에 맞춰 빔 축은 {H_O}, 고정점은 {H_G}에 두었어요. 빔 축에서 P까지 {OP:g} mm, E까지 {OE:g} mm, 반지름 막대 {GN:g} mm, 평행 막대 {MN:g} mm예요. 이 비율은 원본 모델과 거의 같아요.",
        f"고리와 핀이 들어가게 주 링크와 뒤 링크를 원본보다 길게 {PN:g} mm로 했어요(원본 비율이면 약 33 mm).",
        f"흔드는 각은 모델의 11.5도에서 {PHI_M:g}도로 키워 십자머리가 {STROKE:.0f} mm 오르내려요. 두 멈춤 꼬치({H_LO}, {H_HI})에 빔이 닿아 멈춰요.",
        "빔의 오른쪽(크랭크 쪽)은 원본 그림 밖이라, 짧은 꼬리를 달고 손잡이를 붙였어요.",
        "모델의 빨간 점(둥근 길과 곧은 길) 대신 왼쪽에 곧은 자를 세워 빔 끝과 십자머리의 틈을 눈으로 견주어요.",
        "실린더는 둥근 통 대신 곧은 자, 오른쪽 벽, 바닥으로 앞이 트이게 했어요. 덮개와 누르개는 뺐고, 피스톤 막대는 짧아요. 피스톤은 위로 갈 때 오른쪽 벽보다 높이 올라가요.",
        f"높은 곧은 자를 손으로 밀어도 안 뽑히게 안내틀은 {SK_FR} mm 꼬치 {len(H_FR)}개로 걸고, 반지름 막대가 지나는 가운데는 좁게 비웠어요.",
        "손가락이 덜 끼게 손잡이를 축 가까이에 두고, 앞의 고리와 꼬치를 손가락이 안 건드리게 손잡이 기둥을 길게 했어요.",
        "N 핀 둘레의 세 막대 끝과 주 링크의 아래 끝을 크고 둥글게 해서 손가락이 가위처럼 끼지 않게 했어요.",
        "앞뒤 차례를 바꿨어요. 십자머리를 링크 앞에, 평행 막대를 맨 앞 층에 두어 핀이 덜 휘게 했어요.",
        "핀 구멍에는 조금씩 놀이가 있어 십자머리가 1 mm 안쪽으로 흔들릴 수 있어요. 손을 놓으면 빔은 무게로 왼쪽 끝이 내려가 아래 멈춤에 걸려요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "막대가 뻑뻑하면 구멍 안을 꼬치로 몇 번 돌려 다듬고, 첫 층이 옆으로 퍼졌으면 테두리를 깎아요. "
         "막대를 누르거나 세게 당기지 말고 손잡이만 살살 움직여요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
def weights():
    """부품마다 (무게 N, 제 좌표의 무게중심)"""
    out = {}
    for nm, m, pl in (("beam", beam_local(), beam_plan()), ("rbar", rbar_local(), rbar_plan()), ("main", main_local(), main_plan()),
                      ("back", back_local(), back_plan()), ("head", head_local(), head_plan()), ("pbar", pbar_local(), pbar_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


def _angles(phi):
    s = state(phi)
    return {"beam": phi, "rbar": s["rb"], "main": s["up"], "back": s["up"], "pbar": phi, "head": 0.0, "fix": 0.0}


BODIES = ["beam", "rbar", "main", "back", "pbar"]


def statics_solve(phi, extra, sign):
    """평면 평형: 다섯 몸(빔, 반지름 막대, 주 링크, 뒤 링크, 평행 막대)의 핀 힘 14개와 빔에 거는 돌림힘 하나.
    extra: 십자머리에 아래(sign=+1) 또는 위(-1)로 더 거는 짐 N. 돌려줌 (빔에 거는 돌림힘 N mm, {핀: 힘 크기 N})"""
    s, W, ang = state(phi), weights(), _angles(phi)
    at = {"beam": OO, "rbar": GG, "main": s["E"], "back": s["P"], "pbar": s["M"]}
    com = lambda b: np.array(at[b]) + (lambda c, a: np.array([c[0] * math.cos(a) - c[1] * math.sin(a), c[0] * math.sin(a) + c[1] * math.cos(a)]))(W[b][1], ang[b] * DEG)  # noqa: E731
    joints = [("O", "beam", None, OO), ("E", "beam", "main", s["E"]), ("P", "beam", "back", s["P"]), ("G", "rbar", None, GG),
              ("N1", "rbar", "back", s["N"]), ("N2", "rbar", "pbar", s["N"]), ("M", "main", "pbar", s["M"])]
    A, rhs = np.zeros((15, 15)), np.zeros(15)
    for j, (_, a, b, p) in enumerate(joints):
        for body, sg in ((a, 1.0), (b, -1.0)):
            if body is None:
                continue
            i = 3 * BODIES.index(body)
            A[i, 2 * j] += sg
            A[i + 1, 2 * j + 1] += sg
            A[i + 2, 2 * j] += -sg * p[1]
            A[i + 2, 2 * j + 1] += sg * p[0]
    A[3 * BODIES.index("beam") + 2, 14] = 1.0
    loads = [(b, W[b][0], com(b)) for b in BODIES]
    loads.append(("main", W["head"][0] + sign * extra, np.array(s["M"])))
    for b, w, c in loads:
        i = 3 * BODIES.index(b)
        rhs[i + 1] += w
        rhs[i + 2] += w * c[0]
    q = np.linalg.solve(A, rhs)
    f = {n: float(np.hypot(q[2 * j], q[2 * j + 1])) for j, (n, *_) in enumerate(joints)}
    f["H"] = W["head"][0] + extra
    return float(q[14]), f


PINS = [("E", "beam", "main"), ("P", "beam", "back"), ("G", "rbar", "fix"), ("N1", "rbar", "back"), ("N2", "rbar", "pbar"), ("M", "main", "pbar"), ("H", "main", "head")]


def torque_need(mu, extra=1.0):
    """빔을 천천히 돌리는 데 드는 돌림힘 N mm(축 O의 마찰은 따로 셈): 무게 + 십자머리의 1 N 짐 + 움직이는 핀 마찰. (가장 큰 돌림힘, 그때 축에 걸리는 힘)"""
    worst, at_o = 0.0, 0.0
    for phi in np.arange(-PHI_M, PHI_M + 0.01, 1.0):
        a0, a1 = _angles(phi - 0.05), _angles(phi + 0.05)
        rate = {k: ((a1[k] - a0[k] + 180) % 360 - 180) / 0.1 for k in a0}
        for way in (1.0, -1.0):                                               # 올릴 때(짐은 아래로), 내릴 때(짐은 위로)
            T, f = statics_solve(float(phi), extra, way)
            drive = way * abs(T)
            fric = sum(mu * f[n] * K.TURN_D / 2 * abs(rate[a] - rate[b]) for n, a, b in PINS)
            need = max(drive, 0.0) + fric
            if need > worst:
                worst, at_o = need, f["O"]
    return worst, at_o


J_O = X.Journal((Z10, Z10 + 2.0), (Z_HUB - 2.0, Z_HUB), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands():
    return X.pushes((HAND_X, 0.0, Z_HEND - 7.5), (HAND_X, 0.0, Z_HEND), (0.0, -1.0, 0.0))


def hand_table():
    out = {}
    for mu in X.MUS:
        T, fo = torque_need(mu)
        out[mu] = X.turn_need(J_O, mu, hands(), loads=[((0.0, -fo, 0.0), (0.0, 0.0, (Z10 + Z11) / 2))], torque=T)
    return out


def stop_force(push):
    """빔 끝 E를 push N 으로 밀어 멈춤 꼬치에 닿았을 때 꼬치가 받는 힘 N: 닿는 점은 빔 좌표의 x(축에서의 팔)"""
    dx, dy = abs(STH[0] - OO[0]), abs(STH[1] - OO[1])
    arm = dx * math.cos(PHI_M * DEG) + dy * math.sin(PHI_M * DEG)
    return push * OE / arm, arm


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)               # noqa: E731
    sk_w = math.pi * d ** 3 / 32
    mid1, mid2, mid3, mid4 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2, (Z40 + Z41) / 2
    fs, arm = stop_force(H)
    push = 10.0
    out = [("멈춤 꼬치(빔 끝을 50 뉴턴으로 밀 때)", X.skewer(fs, mid1, d, "외팔"), X.LIM_SK),
           ("빔 축 꼬치(빔 끝을 50 뉴턴으로 밀어 멈춤에 닿았을 때)", X.skewer(abs(fs - H), mid1, d, "외팔"), X.LIM_SK),
           ("빔 축 꼬치(빔을 축 가까이에서 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("고정점 꼬치(반지름 막대를 50 뉴턴으로 당길 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("첫째와 둘째 층을 잇는 핀(50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("십자머리 핀(십자머리를 50 뉴턴으로 누를 때)", X.skewer(H, mid3 - mid2, d, "외팔"), X.LIM_SK),
           ("평행 막대의 핀(평행 막대를 50 뉴턴으로 눌러 두 핀이 나눠 받음)", X.skewer(H / 2, mid4 - mid2, d, "외팔"), X.LIM_SK),
           ("손잡이 기둥 밑동(10 뉴턴, 속심은 안 셈)", push * (Z_HEND - 7.5 - Z11) / tube(H_POST, K.FIT_D), X.LIM_X),
           ("빔 앞에서 본 굽힘(끝을 50 뉴턴으로 밀어 멈춤에 닿았을 때 닿는 자리)", H * (OE - stop_force(H)[1]) / ((Z11 - Z10) * (2 * EAR_W) ** 2 / 6), X.LIM_P),
           ("빔 앞뒤 굽힘(끝을 손가락이 10 뉴턴으로 누를 때)", push * OE / ((2 * END_R) * (Z11 - Z10) ** 2 / 6 * 2), X.LIM_P)]
    for nm, L_, w, t in (("반지름 막대", GN, W_RB, Z11 - Z10), ("주 링크", PN, W_MAIN, Z21 - Z20), ("뒤 링크", PN, W_BACK, Z21 - Z20), ("평행 막대", MN, W_RB, Z41 - Z40)):
        out.append((f"{nm} 앞뒤 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * L_ / 4 / (w * t ** 2 / 6), X.LIM_P))
    for nm, r, hole, t in (("반지름 막대", R_EYE, K.TURN_D, Z11 - Z10), ("주 링크", R_MAIN, K.TURN_D, Z21 - Z20), ("뒤 링크", R_EYE, K.TURN_D, Z21 - Z20), ("평행 막대", R_EYE, K.TURN_D, Z41 - Z40)):
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * r - hole) * t), X.LIM_P))
    # 피스톤을 앞에서 뒤로 누름: 뒤에 받치는 것이 없으므로 막대 전체가 받음
    a_ = -(PS_TOP - PS_H / 2) - XH_HH
    out.append(("피스톤 막대 앞뒤 굽힘(피스톤을 10 뉴턴으로 뒤로 누를 때)", 10.0 * a_ / (ROD_W * (Z31 - Z30) ** 2 / 6), X.LIM_P))
    out.append(("피스톤 막대 당김(50 뉴턴)", H / (ROD_W * (Z31 - Z30)), X.LIM_P))
    span = P_HI[1] - P_LO[3]
    out.append(("곧은 자(받침 사이 가운데를 50 뉴턴으로 누를 때)", H * span / 4 / ((WALL_L - RUL_X0) * (ZW1 - ZR) ** 2 / 6), X.LIM_P))
    out.append(("실린더 오른쪽 벽(위 끝을 50 뉴턴으로 옆으로 밀 때)", H * (P_R[3] - CAP_Y1) / (ZW1 * (P_R[2] - P_R[0]) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, ZW1) for x, y in ((RUL_X0, RUL_Y0), (RUL_X0, RUL_Y1), (WALL_L, RUL_Y1), (RUL_X0, BR_Y0), (RUL_X0, BR_Y1), (WALL_L, 80.0), (P_R[2], 10.0), (P_R[2], P_R[3]))]
    return X.anchor_pull(legs_plan(), peg_xy(), {"안내틀 앞면": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    r_ = circ(K.RING_OD / 2)
    at = lambda x, y: affinity.translate(r_, x, y)                             # noqa: E731
    return {"빔": ("W", fat(beam_plan(False)), Z11),
            "빔 축 통": ("W", fat(circ(HUB_R)), Z_HUB),
            "손잡이 기둥": ("W", fat(circ(H_POST / 2, (HAND_X, 0.0))), Z_HEND),
            "반지름 막대": ("R", fat(bar(GN, W_RB, R_EYE, r2=R_N)), Z11),
            "주 링크": ("S", fat(bar(PN, W_MAIN, R_MAIN, True, R_M)), Z21),
            "E 핀 고리": ("S", fat(r_), Z21 + 2.2),
            "뒤 링크": ("K", fat(bar(PN, W_BACK, R_EYE, True, R_N)), Z21),
            "P 핀 고리": ("K", fat(r_), Z21 + 2.2),
            "N 핀 고리": ("K", fat(at(0.0, -PN)), Z41 + 2.2),
            "십자머리": ("H", fat(head_plan()), Z31),
            "평행 막대": ("B", fat(bar(MN, W_RB, R_EYE, r2=R_N)), Z41),
            "M 핀 고리": ("B", fat(r_), Z41 + 2.2),
            "곧은 자": ("fix", fat(ruler_plan()), ZW1),
            "실린더 오른쪽 벽": ("fix", fat(box(*P_R)), ZW1),
            "실린더 바닥": ("fix", fat(box(WALL_L, CAP_Y0, WALL_R, CAP_Y1)), ZW1),
            "아래 멈춤 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, STL_)), -K.BOARD_T + SK_ST),
            "위 멈춤 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, STH)), -K.BOARD_T + SK_ST),
            "고정점 고리": ("fix", fat(circ(K.RING_OD / 2, GG)), Z11 + 2.15),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def pin_pairs():
    """핀으로 이어진 짝 (가, 나). 아무것도 잘라 내지 않고 통째로 셈"""
    return [("빔", "주 링크"), ("빔", "뒤 링크"), ("반지름 막대", "뒤 링크"), ("반지름 막대", "평행 막대"), ("뒤 링크", "평행 막대"),
            ("주 링크", "평행 막대"), ("주 링크", "십자머리"), ("평행 막대", "십자머리")]


def pinch_skip():
    pin = "핀으로 이어진 짝은 아무것도 빼지 않고 따로 셈"
    out = {frozenset(q): pin for q in pin_pairs()}
    own = "제 핀의 멈춤 고리"
    for q in (("빔", "E 핀 고리"), ("빔", "P 핀 고리"), ("반지름 막대", "N 핀 고리"), ("평행 막대", "N 핀 고리"),
              ("주 링크", "M 핀 고리"), ("십자머리", "M 핀 고리"), ("반지름 막대", "고정점 고리")):
        out[frozenset(q)] = own
    return out


def _path():
    def fn(t, e):
        s = state(t)
        return {"W": (t, OO), "R": (s["rb"], GG), "S": (s["up"], s["E"]), "K": (s["up"], s["P"]), "H": (0.0, s["M"]), "B": (t, s["M"])}
    return X.Path("손잡이를 끝에서 끝까지 흔듦", fn, -PHI_M, PHI_M, "swing", hand=[("W", (HAND_X, 0.0))], same="막대 길이(핀 사이)로 정해지고 뽑기 오차에 안 바뀜")


def _no_play():
    why = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"
    return {g: why for g in "WRSKHB"}


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [_path()], skip=pinch_skip(), no_play=_no_play())


@lru_cache(None)
def pin_nip(i):
    a, b = pin_pairs()[i]

    def bodies(e):
        B = pinch_bodies(e)
        return {n: B[n] for n in (a, b)}
    moving = {pinch_bodies(0.0)[n][0] for n in (a, b)}
    return X.Pinch(bodies, [_path()], no_play={g: w for g, w in _no_play().items() if g in moving})


# ═════════════════ 검사 ═════════════════
def seen():
    def along(kind, pts, z):
        def f(phi):
            s = state(phi)
            c, a = {"main": (s["E"], s["up"]), "back": (s["P"], s["up"]), "rbar": (GG, s["rb"]), "pbar": (s["M"], phi), "head": (s["M"], 0.0), "beam": (OO, phi)}[kind]
            out = []
            for x, y in pts:
                q = mv(Point(x, y), a, c)
                out.append(np.array([q.x, q.y, z]))
            return out
        return f

    def solids(phi):
        return [m for k, m in {**statics(), **movers(phi)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.25, 1.7, 6.0), (0.25, 1.7, 0.0), (10.0, 90.0, 12.0), 50.0)
    items = {"빔 끝": along("beam", [(-OE + x, y) for x in (-6.0, 0.0, 6.0, 12.0) for y in (-6.0, 6.0)], Z11 + 0.05),
             "빔": along("beam", [(x, y) for x in np.arange(-86.0, -8.0, 8.0) for y in (-5.0, 5.0)], Z11 + 0.05),
             "주 링크": along("main", [(x, -y) for x in (-4.0, 4.0) for y in np.arange(10.0, PN - 8, 5.0)], Z21 + 0.05),
             "뒤 링크": along("back", [(x, -y) for x in (-3.5, 3.5) for y in np.arange(10.0, PN - 8, 5.0)], Z21 + 0.05),
             "반지름 막대": along("rbar", [(x, y) for x in np.arange(10.0, GN - 6, 6.0) for y in (-2.8, 2.8)], Z11 + 0.05),
             "평행 막대": along("pbar", [(x, y) for x in np.arange(8.0, MN - 6, 5.0) for y in (-2.8, 2.8)], Z41 + 0.05),
             "십자머리": along("head", [(x, y) for x in (-6.0, 6.0) for y in (-5.0, 5.0)], Z31 + 0.05),
             "피스톤": along("head", [(x, y) for x in (-6.0, -3.0, 3.0, 6.0) for y in np.arange(PS_TOP - PS_H + 2, PS_TOP - 1, 3.0)], Z31 + 0.05)}
    return X.seen(items, solids, [float(a) for a in np.linspace(-PHI_M, PHI_M, 5)], eye)


def play_dev():
    """핀 구멍 놀음(반지름 (도는 구멍 - 꼬치) / 2)만큼 막대 길이가 늘거나 줄 때 M이 곧은 선에서 벗어나는 가장 큰 값 mm"""
    p, worst = (K.TURN_D - K.SKEWER_D) / 2, 0.0
    for phi in POSES:
        s = state(phi)
        E, P = s["E"], s["P"]
        for dg in (-p, p):
            for dk in (-2 * p, 2 * p):
                for ds in (-p, p):
                    for db in (-2 * p, 2 * p):
                        N = cross(P, PN + dk, GG, GN + dg, s["N"])
                        M = cross(E, PN + ds, N, MN + db, s["M"])
                        worst = max(worst, abs(M[0] - EX))
    return worst


PIN_F = {}


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_O, H_G, H_LO, H_HI, *H_FR]
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 안내틀이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and legs_plan().bounds[1] >= K.BASE_TOP
             and all(legs_plan().contains(K.fit_hole(*c).buffer(K.MIN_WALL)) for c in peg_xy()),
             f"빔 축 {H_O}, 고정점 {H_G}, 멈춤 {H_LO} {H_HI}, 안내틀 {', '.join(H_FR)}. 안내틀 아래 끝 {legs_plan().bounds[1]:g}, 위 끝 {RUL_Y1:g}(뒤판 {K.BOARD_Y[1]:g})")
    fine = [state(float(a)) for a in np.linspace(-PHI_M, PHI_M, 261)]
    dev = max(abs(s["M"][0] - EX) for s in fine)
    arc = max(s["E"][0] for s in fine) - min(s["E"][0] for s in fine)
    rows.add("요점: 빔 끝 E는 둥근 길인데 십자머리 핀 M은 곧은 길", dev < 0.05 and arc > 2.0,
             f"M이 곧은 선에서 벗어남 {dev:.4f} mm, E는 좌우로 {arc:.2f} mm 둥글게 감({arc / max(dev, 1e-6):.0f}배). 오르내림 {STROKE:.1f} mm(흔드는 각 {PHI_M:g}도)")
    g_m = [s["M"][0] - XH_HW - WALL_L for s in fine]
    g_e = [s["E"][0] - END_R - WALL_L for s in fine]
    rows.add("요점이 눈에 보임: 곧은 자와의 틈이 십자머리는 그대로, 빔 끝은 2 mm 넘게 변함", max(g_m) - min(g_m) < 0.1 and max(g_e) - min(g_e) > 2.0 and min(g_e) > 1.0,
             f"십자머리 틈 {min(g_m):.2f} 부터 {max(g_m):.2f}, 빔 끝 틈 {min(g_e):.2f} 부터 {max(g_e):.2f} mm")
    lens = max(max(abs(math.dist(s["P"], s["N"]) - PN), abs(math.dist(GG, s["N"]) - GN), abs(math.dist(s["E"], s["M"]) - PN), abs(math.dist(s["M"], s["N"]) - MN)) for s in fine)
    rows.add("요점: 평행사변형(주 링크와 뒤 링크, 평행 막대와 빔이 늘 평행)이고 직선점 조건이 맞음", lens < 1e-6 and abs(OP * OP - GN * MN) < 1e-9,
             f"막대 길이 어긋남 {lens:.6f} mm, 배수 {KK:.3f}. 빔 O에서 P까지 {OP:g}의 제곱 = 반지름 막대 {GN:g} 곱 P에서 E까지 {MN:g}")
    ref = dict(k=1.75 / 1.056, op=1.056 / 1.75, gn=1.605 / 1.75, mn=0.694 / 1.75)
    mine = dict(k=KK, op=OP / OE, gn=GN / OE, mn=MN / OE)
    err = {n: abs(mine[n] / ref[n] - 1) for n in ref}
    rows.add("원본 설계표(빔 축에서 E까지를 1로 본 길이, 배수)와 2퍼센트 안. 링크 길이와 흔드는 각만 일부러 키움", max(err.values()) < 0.02 and PN / OE > 0.58 / 1.75 and PHI_M >= 11.537,
             ", ".join(f"{n} {mine[n]:.3f}(원본 {ref[n]:.3f})" for n in ref) + f". 링크 {PN / OE:.3f}(원본 {0.58 / 1.75:.3f}), 흔드는 각 {PHI_M:g}(원본 11.54)")
    pd = play_dev()
    rows.add("핀 놀음을 넣어도 십자머리가 벽에 안 닿음", pd + 0.3 < GAP, f"놀음 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm 씩이면 옆으로 최대 {pd:.2f} mm, 벽 틈 {GAP:g}(뽑기 오차 몫 0.3 을 남김)")
    pb = [MY_LO + PS_TOP - PS_H, MY_HI + PS_TOP]
    rows.add("피스톤은 실린더 바닥에 안 닿고 위아래로 오감", pb[0] - CAP_Y1 >= 1.0 and WALL_R - WALL_L == 2 * (XH_HW + GAP),
             f"피스톤 아래 끝 가장 낮을 때 {pb[0]:.1f}(바닥 {CAP_Y1:g}), 위 끝 가장 높을 때 {pb[1]:.1f}, 오른쪽 벽 위 끝 {P_R[3]:g}")
    S0 = statics()
    lo, hi = place(beam_local(), PHI_M + 0.6, OO), place(beam_local(), -PHI_M - 0.6, OO)
    stop_lo, stop_hi = X.hit(lo, S0["아래 멈춤 꼬치"]), X.hit(hi, S0["위 멈춤 꼬치"])
    free = max(X.hit(place(beam_local(), a, OO), S0[n]) for a in (-PHI_M, PHI_M) for n in ("아래 멈춤 꼬치", "위 멈춤 꼬치"))
    rows.add("흔드는 각의 두 끝에서 빔이 멈춤 꼬치에 멈춤", stop_lo > 0.1 and stop_hi > 0.1 and free <= X.TOL_V,
             f"{PHI_M:g}도를 0.6도 넘기면 아래 꼬치와 {stop_lo:.1f}, 위 꼬치와 {stop_hi:.1f} 세제곱 mm 겹침(막힘). 귀의 반폭 {EAR_W:.2f}, 끝에서는 겹침 {free:.4f}")
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", HAND_X >= 18 and Z_HEND >= max(Z_P0 + SK_N, ZW1, Z41 + 2.2) + 3.5,
             f"반지름 {HAND_X:.0f} mm, 앞 끝 {Z_HEND:g}, 다른 것의 가장 앞 {max(Z_P0 + SK_N, ZW1, Z41 + 2.2):g}")
    worst = (99.0, "")
    for a in POSES:
        others = {k: v for k, v in {**S0, **movers(a)}.items() if k not in ("빔", "손잡이 속심")}
        others["빔 몸"] = K.prism(beam_plan(), Z10, Z11).rotate((0, 0, a)).translate((OO[0], OO[1], 0))
        g = X.finger_gap(hand_at(a), H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐", worst[0] >= X.FING_NEED, f"가장 가까운 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    hv = hands()
    rows.add(*X.lock_row({"빔": X.turn_lock(J_O, hv)}))
    rows.add(*X.hand_row({"손잡이 흔들기(1 뉴턴 짐은 십자머리에)": hand_table()}))
    pins = [f"pin_nip({i}).run(0, 1)" for i in range(len(pin_pairs()))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pins])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 빔과 멈춤, 막대와 막대, 피스톤과 실린더")
    got = [pin_nip(i).merge([J[j]]) for i, j in enumerate(pins)]
    PIN_F.clear()
    PIN_F.update({f"{a}, {b} 짝은": (r["F16"], r["F10"]) for (a, b), r in zip(pin_pairs(), got)})
    rows.add(f"핀으로 이어진 짝의 끼임(핀 둘레도 빼지 않고 두 부품을 통째로 셈): {X.PINCH_LIM:.1f} 뉴턴 아래", all(r["ok"] for r in got),
             ", ".join(f"{k} 지름 16 은 {v[0]:.1f}, 지름 10 은 {v[1]:.1f} 뉴턴" for k, v in PIN_F.items()) + "".join(". " + r["text"] for r in got if not r["ok"]))
    rows.stress(stress_rows(), note=f"손잡이를 흔드는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴. 빔 끝 50 뉴턴이면 멈춤 꼬치에는 {stop_force(X.HOLD)[0]:.0f} 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(2도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, a0, z = statics(), movers(0.0), (0, 0, 1)
    todo = [*((k, S[k], z, 30) for k in ("빔 축 꼬치", "빔 축 뒤 고리", "고정점 꼬치", "고정점 뒤 고리", "아래 멈춤 꼬치", "위 멈춤 꼬치")),
            ("빔과 핀", a0["빔"] + a0["E 핀"] + a0["P 핀"] + a0["손잡이 속심"], z, 40), ("빔 축 앞 고리", S["빔 축 앞 고리"], z, 30),
            ("반지름 막대와 핀", a0["반지름 막대"] + a0["N 핀"], z, 40), ("고정점 앞 고리", S["고정점 앞 고리"], z, 30),
            *((f"{k} 핀 사이 고리", a0[f"{k} 핀 사이 고리"], z, 30) for k in "EPN"),
            ("주 링크와 M 핀", a0["주 링크"] + a0["M 핀"], z, 35), ("뒤 링크", a0["뒤 링크"], z, 30),
            *((k, a0[k], z, 25) for k in ("E 핀 앞 고리", "P 핀 앞 고리", "N 핀 긴 고리", "N 핀 둘째 긴 고리", "M 핀 사이 고리")),
            ("십자머리", a0["십자머리"], z, 25), ("M 핀 둘째 사이 고리", a0["M 핀 둘째 사이 고리"], z, 20),
            ("평행 막대", a0["평행 막대"], z, 20), ("N 핀 앞 고리", a0["N 핀 앞 고리"], z, 15), ("M 핀 앞 고리", a0["M 핀 앞 고리"], z, 15),
            ("안내틀", S["안내틀"], z, 40), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 35) for h in H_FR)]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"빔이 앞으로": X.first_stop(a0["빔"], [S["빔 축 앞 고리"]]), "빔이 뒤로": X.first_stop(a0["빔"], [S["빔 축 뒤 고리"]], (0, 0, -1)),
            "반지름 막대가 앞으로": X.first_stop(a0["반지름 막대"], [S["고정점 앞 고리"]]), "주 링크가 앞으로": X.first_stop(a0["주 링크"], [a0["E 핀 앞 고리"], a0["M 핀 사이 고리"]]),
            "뒤 링크가 앞으로": X.first_stop(a0["뒤 링크"], [a0["P 핀 앞 고리"], a0["N 핀 긴 고리"]]), "십자머리가 앞으로": X.first_stop(a0["십자머리"], [a0["M 핀 둘째 사이 고리"]]),
            "평행 막대가 앞으로": X.first_stop(a0["평행 막대"], [a0["M 핀 앞 고리"], a0["N 핀 앞 고리"]]), "평행 막대가 뒤로": X.first_stop(a0["평행 막대"], [a0["M 핀 둘째 사이 고리"], a0["N 핀 둘째 긴 고리"]], (0, 0, -1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 2.6 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"빔 축": SK_O - K.BOARD_T, "고정점": SK_G - K.BOARD_T, "멈춤": SK_ST - K.BOARD_T, "안내틀": SK_FR - K.BOARD_T, "N 핀": Z_P0 + SK_N, "M 핀": Z20 + SK_M, "E·P 핀": Z_P0 + SK_EP}
    lens_ = [s_["len"] for s_ in SKEWERS]
    rows.add("꼬치 길이 5 mm 단위이고 15 mm 이상, 뒤판 앞 40 mm 이내, 꼬치 끝이 다음 층에 안 걸림",
             all(n_ % 5 == 0 and n_ >= 15 for n_ in lens_) and max(proud.values()) <= 40 and SK_ST - K.BOARD_T < Z20 and Z_P0 + SK_EP < Z30 + 2.0,
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()))
    every = [*S, *a0]
    rows.add("멈춤 고리 개수가 입체와 같음", sum(1 for k in every if "고리" in k and "긴" not in k) == RINGS[2] and sum(1 for k in every if "긴 고리" in k) == RINGS[4],
             f"2 mm 고리 {RINGS[2]}개, 4 mm 고리 {RINGS[4]}개")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    want = sorted(_by_len().items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == want and 5 <= len(T) <= 9 and named == set(used)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#cbd5e1", "#475569"), "빔": ("#94a3b8", "#334155"), "황동": ("#fde047", "#854d0e"), "쇠": ("#bfdbfe", "#1e40af"), "머리": ("#fdba74", "#9a3412")}


def front(phi):
    """앞에서 본 모양(뒤에 있는 것부터). 키 → (모양, 색)"""
    s = state(phi)
    guide = guide_plan().difference(unary_union([K.fit_hole(*c) for c in peg_xy()]))
    return {"빔": (mv(beam_plan(), phi, OO), "빔"), "반지름": (mv(rbar_plan(), s["rb"], GG), "황동"),
            "주": (mv(main_plan(), s["up"], s["E"]), "쇠"), "뒤": (mv(back_plan(), s["up"], s["P"]), "쇠"),
            "틀": (guide, "틀"), "머리": (mv(head_plan(), 0.0, s["M"]), "머리"), "평행": (mv(pbar_plan(), phi, s["M"]), "황동")}


def draw_assembly():
    f = K.Fig(1420, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "빔을 흔들면 십자머리(M)는 곧은 자와 같은 틈을 지키며 곧게, 빔 끝(E)은 둥글게 움직여요", "s", "start", px=True)
    f.at(510, 830, 4.0)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-113, 0, 113, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    s = state(0.0)
    for k, (g, c) in front(0.0).items():
        f.path(g, *COL[c], 1.0, 0.9)
    f.path(mv(beam_plan(False), PHI_M, OO), "none", "#64748b", 0.8, 0.5)
    f.path(mv(beam_plan(False), -PHI_M, OO), "none", "#64748b", 0.8, 0.5)
    hc = hand_at(0.0)
    f.path(circ(H_POST / 2, hc), "#64748b", "#1e293b", 1.0)
    f.skewer_end(*hc, name="")
    for k in "EPNM":
        f.skewer_end(*s[k], name="")
        f.text(s[k][0] + 7.5, s[k][1] + 4.5, k, "t")
    for h, p in ((H_O, OO), (H_G, GG), (H_LO, STL_), (H_HI, STH)):
        f.skewer_end(*p, name="")
        f.text(p[0], p[1] - 9.5, h, "hn")
    for h in H_FR:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + (8.0 if h[0] == "F" else -8.5), y - 1.2, h, "hn")
    f.line(hc[0] + 7, hc[1] - 15, hc[0] + 7, hc[1] + 15, "arr", True, True)
    f.line(-14.0, s["M"][1] - STROKE / 2, -14.0, s["M"][1] + STROKE / 2, "arr", True, True)
    f.label(hc[0], hc[1] - 6, 72, 108, "손잡이", "start")
    f.label(40.0, OO[1] - 8, 48, 108, "빔(축 O)", "end")
    f.label(-62.0, s["M"][1] - 0.5, -112, 62, "반지름 막대 G·N", "start")
    f.label((s["N"][0] + s["M"][0]) / 2 + 4, s["M"][1] - 4, 30, 62, "평행 막대 M·N", "start")
    f.label(s["P"][0] + 4, 106.0, 30, 94, "뒤 링크 P·N", "start")
    f.label(s["E"][0] + 4, 100.0, -12, 86, "주 링크 E·M", "start")
    f.label(s["M"][0] + 7, s["M"][1] - 5, 30, 46, "십자머리(M)", "start")
    f.label(EX + 3, s["M"][1] + PS_TOP - 6, 30, 30, "피스톤", "start")
    f.label(P_R[2] - 4, 24.0, 30, 16, "실린더", "start")
    f.label(RUL_X0 + 3, 138.0, -108, 138, "곧은 자", "start")
    f.label(STH[0] + 2, STH[1], 30, 164, "멈춤 꼬치", "start")
    f.text(1105, 90, "앞뒤 차례(뒤판에서 앞으로)", "t", "start", px=True)
    for i, t in enumerate(["뒤판", "첫째 층: 빔, 반지름 막대", "둘째 층: 주 링크, 뒤 링크", "셋째 층: 십자머리와 피스톤, 안내틀", "넷째 층: 평행 막대", "맨 앞: 손잡이 기둥"]):
        f.text(1105, 116 + 22 * i, t, "s", "start", px=True)
    f.text(1105, 272, "꼬치", "t", "start", px=True)
    for i, (n, c) in enumerate(sorted(_by_len().items(), reverse=True)):
        f.text(1105, 296 + 20 * i, f"{n} mm {c}개", "s", "start", px=True)
    f.text(1105, 410, f"멈춤 고리: 2 mm {RINGS[2]}개, 4 mm {RINGS[4]}개", "s", "start", px=True)
    f.text(1105, 434, f"십자머리 오르내림 {STROKE:.0f} mm", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1200, 920)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"beam": (330, 160, 3.0), "rbar": (880, 140, 3.0), "main": (110, 500, 3.0), "back": (260, 500, 3.0), "head": (410, 500, 3.0), "pbar": (640, 500, 3.0), "guide": (960, 530, 2.6)}
    more = {"beam": [f"축에서 P {OP:g}, E {OE:g}, 손잡이 {HAND_X:g}"], "rbar": [f"두 핀 사이 {GN:g}"], "main": [f"두 핀 사이 {PN:g}"], "back": [f"두 핀 사이 {PN:g}"],
            "head": [f"폭 {2 * XH_HW:g}"], "pbar": [f"두 핀 사이 {MN:g}"], "guide": [f"자와 벽 사이 {WALL_R - WALL_L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 12, p["label"].split("(")[0] if k != "main" else "주 링크(넓음)", "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 3.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 38 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 865, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.",
                     f"멈춤 고리: 2 mm {RINGS[2]}개, 4 mm {RINGS[4]}개. 더 살 것은 없어요. 뽑을 부품은 하나씩 일곱 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = {k: g for k, (g, _) in front(0.0).items()}
    bm, rb, mn, bk, gd, hd, pb = (q[k] for k in ("빔", "반지름", "주", "뒤", "틀", "머리", "평행"))
    base = [H_O, H_G, H_LO, H_HI]
    hx = OO[0] + HAND_X + 8
    steps = [
        dict(cap=T[0], sk=base),
        dict(cap=T[1], new=[bm, rb, mn], sk_old=base),
        dict(cap=T[2], new=[bm, rb], sk_old=base),
        dict(cap=T[3], new=[mn, bk], old=[bm, rb], sk_old=base),
        dict(cap=T[4], new=[hd], old=[bm, rb, mn, bk], sk_old=base),
        dict(cap=T[5], new=[pb], old=[bm, rb, mn, bk, hd], sk_old=base),
        dict(cap=T[6], new=[gd], old=[bm, rb, mn, bk, hd, pb], sk=H_FR, sk_old=base),
        dict(cap=T[7], old=[bm, rb, mn, bk, gd, hd, pb], sk_old=[*base, *H_FR], arrows=[(hx, OO[1] - 14, hx, OO[1] + 14), (-14.0, GG[1] - STROKE / 2, -14.0, GG[1] + STROKE / 2)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=480,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid, t=2: dict(kind="ring", t=t, solid=solid)                        # noqa: E731
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[sk_(SK_O, H_O, S["빔 축 꼬치"]), rg(S["빔 축 뒤 고리"]), sk_(SK_G, H_G, S["고정점 꼬치"]), rg(S["고정점 뒤 고리"]),
                             sk_(SK_ST, H_LO, S["아래 멈춤 꼬치"]), sk_(SK_ST, H_HI, S["위 멈춤 꼬치"])]),
        dict(text=T[1], add=[pr("beam", m["빔"]), pr("rbar", m["반지름 막대"]), pr("main", m["주 링크"]),
                             sk_(SK_EP, "E", m["E 핀"]), sk_(SK_EP, "P", m["P 핀"]), sk_(SK_N, "N", m["N 핀"]), sk_(SK_M, "M", m["M 핀"]), sk_(SK_HA, "손잡이", m["손잡이 속심"])]),
        dict(text=T[2], add=[rg(S["빔 축 앞 고리"]), rg(S["고정점 앞 고리"]), rg(m["E 핀 사이 고리"]), rg(m["P 핀 사이 고리"]), rg(m["N 핀 사이 고리"])]),
        dict(text=T[3], add=[pr("back", m["뒤 링크"]), rg(m["E 핀 앞 고리"]), rg(m["P 핀 앞 고리"]), rg(m["N 핀 긴 고리"], 4), rg(m["N 핀 둘째 긴 고리"], 4), rg(m["M 핀 사이 고리"])]),
        dict(text=T[4], add=[pr("head", m["십자머리"]), rg(m["M 핀 둘째 사이 고리"])]),
        dict(text=T[5], add=[pr("pbar", m["평행 막대"]), rg(m["M 핀 앞 고리"]), rg(m["N 핀 앞 고리"])]),
        dict(text=T[6], add=[pr("guide", S["안내틀"]), *[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR]]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
