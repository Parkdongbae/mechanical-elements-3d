# 336 선박 측면 레버 평행 운동 배열 — 출력만으로 만들기
# 아래의 측면 레버(축 O)를 흔들면, 레버 위 Q 에서 올라간 세로 막대의 위 끝 P 를 흔들 축 팔(고정점 F)이 붙잡는다.
# 세로 막대, 평행 막대, 측면 막대, 레버가 평행사변형 Q·P·C·E 라서, 위쪽의 십자머리 C 는 곧게 오르내린다
# (O, 세로 막대 위의 곧게 가는 점, C 가 한 줄: 그 점의 움직임이 2.5배로 커짐).
# 332 와 다른 점: 고정점을 붙잡는 것이 아래의 반지름 막대가 아니라 맨 위 흔들 축의 팔이고, 곧게 가는 점에는 핀이 없다.
# 원본(src/mm507/models/m336.ts, kit/k336.ts, docs/mm507-sheets/336.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 레버 각은 반시계가 +, 0도는 수평.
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

NO = 336
NAME = "선박 측면 레버 평행 운동 배열"
MODEL = "m336"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_F, H_ST = "E5", "N14", "L7"                     # 레버 축, 흔들 축, 레버가 올라가다 멈추는 꼬치
H_FR = ["L8", "M8", "K8", "K9", "Q3", "Q5", "S3", "S6", "T1", "T4", "Q12", "Q13", "S13"]      # 안내틀 꼬치
OO, FF, ST = K.hole(H_O), K.hole(H_F), K.hole(H_ST)
OQ = 40.0                                              # 레버 축에서 세로 막대 핀(원본 0.8 곱하기 50)
OE = 100.0                                             # 레버 축에서 측면 막대 핀(원본 2.0 곱하기 50)
PC = OE - OQ                                           # 평행 막대(원본 1.2 곱하기 50)
HL = 81.7                                              # 세로 막대와 측면 막대 핀 사이
RF = 52.4                                              # 흔들 축 팔 핀 사이
KK = OE / OQ                                           # 평행사변형이 키우는 배수(2.5)
SS = 1.0 / KK                                          # 세로 막대에서 곧게 가는 점(Q 에서 P 쪽으로)
PHI0, AMP = -13.0, 10.0                                # 레버 각의 가운데와 흔드는 각
PHI_LO, PHI_HI = PHI0 - AMP, PHI0 + AMP
HAND_X, HAND_Y = -34.0, 0.0                            # 손잡이 기둥(레버 좌표)
HAND_R = math.hypot(HAND_X, HAND_Y)

# 레버
W_TAIL, W_O = 8.0, 9.0                                 # 꼬리와 축 자리의 반폭
HUB_R = 8.0                                            # 축 둘레 통
END_R = OO[1] + OE * math.sin(PHI_LO * DEG) - K.BASE_TOP - 0.02      # 끝 동그라미: 다 내려가면 바닥판에 닿아 멈춤
EAR_W = (ST[1] - OO[1]) * math.cos(PHI_HI * DEG) - (ST[0] - OO[0]) * math.sin(PHI_HI * DEG) - K.SKEWER_D / 2 - 0.02  # 귀: 다 올라가면 멈춤 꼬치에 닿음
EAR_X0, EAR_X1 = 66.0, 70.0
# 막대
W_ARM, R_ARM, BOSS_R = 12.0, 7.0, 7.2                   # 흔들 축 팔의 폭, 눈 반지름, 흔들 축 통 반지름
W_VR, R_VR = 15.0, 8.5                                 # 세로 막대
W_SR, R_SR = 17.0, 8.5                                 # 측면 막대
W_PB, R_PB = 13.0, 8.5                                  # 평행 막대
# 십자머리와 피스톤(C 가 원점)
XH_HW, XH_HH = 11.0, 7.0                               # 피스톤 쪽 반폭, 십자머리 반높이
GUS_W, GUS_H = 8.0, 9.0                                 # 십자머리 밑 비스듬한 살의 반폭, 깊이(오목한 구석을 메워 손가락이 안 끼게)
HD_HW = 8.0                                            # 십자머리 반폭
ROD_W, ROD_T = 7.0, 3.0                                # 피스톤 막대 폭과 두께(얇게: 뒤로 눌려도 안 부러지게)
PS_TOP, PS_H = -39.0, 12.0                             # 피스톤 윗면, 높이(측면 레버와 손가락이 안 끼게 높이 둠)
PS_SH = 9.5                                            # 피스톤 윗어깨를 비스듬히 깎은 높이(손가락이 밀려나게)
GAP = 1.5                                              # 십자머리, 피스톤과 곧은 벽 사이(닿지 않음)


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(phi, dh=0.0, dr=0.0, ds=0.0, dp=0.0):
    """레버 각(도) → 핀 자리와 막대 각. dh, dr, ds, dp: 세로 막대, 팔, 측면 막대, 평행 막대의 길이 어긋남(핀 놀음 셈)"""
    e = (math.cos(phi * DEG), math.sin(phi * DEG))
    Q = (OO[0] + OQ * e[0], OO[1] + OQ * e[1])
    E = (OO[0] + OE * e[0], OO[1] + OE * e[1])

    def cross(c0, r0, c1, r1):
        dx, dy = c1[0] - c0[0], c1[1] - c0[1]
        d = math.hypot(dx, dy)
        a = (r0 * r0 - r1 * r1 + d * d) / (2 * d)
        h = math.sqrt(r0 * r0 - a * a)
        m = (c0[0] + a * dx / d, c0[1] + a * dy / d)
        return [(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)]
    P = min(cross(FF, RF + dr, Q, HL + dh), key=lambda q: q[0])
    if ds or dp:
        C = max(cross(E, HL + ds, P, PC + dp), key=lambda q: q[1])
    else:
        C = (P[0] + E[0] - Q[0], P[1] + E[1] - Q[1])
    return dict(phi=phi, Q=Q, E=E, P=P, C=C, up=math.atan2(P[1] - Q[1], P[0] - Q[0]) / DEG - 90.0,
                sd=math.atan2(C[1] - E[1], C[0] - E[0]) / DEG - 90.0, arm=math.atan2(P[1] - FF[1], P[0] - FF[0]) / DEG,
                pb=math.atan2(C[1] - P[1], C[0] - P[0]) / DEG)


FINE = [state(float(a)) for a in np.linspace(PHI_LO, PHI_HI, 481)]
EX = (max(s["C"][0] for s in FINE) + min(s["C"][0] for s in FINE)) / 2          # 십자머리가 지나는 곧은 선의 x
CY_LO, CY_HI = state(PHI_LO)["C"][1], state(PHI_HI)["C"][1]
STROKE = CY_HI - CY_LO
POSES = [float(a) for a in np.arange(PHI_LO, PHI_HI + 0.1, 2.0)]

WALL_L, WALL_R = EX - XH_HW - GAP, EX + XH_HW + GAP
# 안내틀(앞에서 본 모양)
LW_X0 = WALL_L - 8.0                                   # 왼쪽 벽의 바깥
RW_X1 = WALL_R + 10.0                                  # 오른쪽 긴 벽(곧은 자)의 바깥
CAP_Y0, CAP_Y1 = 16.0, 21.0                            # 실린더 바닥
LW_Y1, RW_Y1 = 99.0, 147.0
P_L = (-5.0, 85.0, WALL_L, LW_Y1)                      # 왼쪽 받침 다리(평행 막대 아래, 멈춤 꼬치 위)
P_L2 = (-5.0, LW_Y1 - 0.1, 4.8, 105.0)                 # 왼쪽 다리의 위로 솟은 귀(K9 꼬치, 세로 막대 오른쪽)
P_R1 = (55.0, 10.0, 106.0, 76.0)                       # 오른쪽 아래 받침 다리
P_R2 = (55.0, 122.0, 96.0, RW_Y1)                      # 오른쪽 위 받침 다리

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.1, 7.1                                    # 첫째 층: 레버, 흔들 축 팔
Z20, Z21 = 9.2, 13.7                                   # 둘째 층: 세로 막대, 측면 막대
Z30, Z31 = 16.0, 20.5                                  # 셋째 층: 평행 막대
Z40, Z41 = 22.9, 27.4                                  # 넷째 층: 십자머리와 피스톤, 안내틀
Z_PAD = Z21 + 1.2                                      # 피스톤 뒤 턱의 뒷면(측면 막대 바로 앞)
ZW1 = 31.0                                             # 안내틀 앞면
ZR = 7.7                                               # 오른쪽 긴 벽의 뒷면
ZCAP = 19.2                                            # 실린더 바닥의 뒷면(끝 핀이 뒤로 지나감)
Z_HUB = 10.5                                           # 레버 축 통의 앞
Z_BOSS = 11.0                                          # 흔들 축 통의 앞
Z_HEND = 39.0                                          # 손잡이 기둥의 앞 끝
H_POST = 12.0                                          # 손잡이 기둥 지름
Z_P0, Z_C0 = 2.1, 6.0                                  # 핀 꼬치의 뒤 끝(C 핀은 앞에서 시작)

SK_O, SK_F, SK_ST, SK_Q, SK_P, SK_C, SK_HA, SK_FR = 20, 20, 15, 15, 25, 25, 25, 35
O_BACK = 1.4                                           # 레버 축 꼬치가 뒤판 뒤로 나오는 길이(앞 끝이 손가락에서 멀어지게)
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def mv(g, ang, c):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def bar(length, w, r, vertical=False):
    """두 눈(원점과 length)이 있는 납작 막대"""
    p = (0.0, length) if vertical else (length, 0.0)
    return unary_union([K.stadium((0, 0), p, w), circ(r), circ(r, p)])


# ═════════════════ 평면 윤곽 ═════════════════
def lever_plan(holes=True):
    """측면 레버(축 O 가 원점): 손잡이 꼬리, 축 둘레, 끝으로 갈수록 가는 팔, 위의 귀(멈춤), 끝 동그라미(바닥에 닿아 멈춤)"""
    body = Polygon([(HAND_X, -W_TAIL), (0.0, -W_O), (OE, -END_R), (OE, END_R), (0.0, W_O), (HAND_X, W_TAIL)])
    ear = Polygon([(EAR_X0 - 5, 4.0), (EAR_X1 + 4, 4.0), (EAR_X1, EAR_W), (EAR_X0, EAR_W)])
    g = unary_union([body, circ(W_TAIL, (HAND_X, HAND_Y)), circ(11.0), ear, circ(END_R, (OE, 0.0), 128)])
    if not holes:
        return g
    return g.difference(unary_union([K.turn_hole(0, 0), K.fit_hole(OQ, 0), K.fit_hole(OE, 0)]))


def arm_eyes():
    return unary_union([K.stadium((0, 0), (RF, 0), W_ARM), circ(BOSS_R), circ(R_ARM, (RF, 0.0))])


def arm_plan():
    """흔들 축 팔(F 가 원점, +x 가 P)"""
    return arm_eyes().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(RF, 0)]))


def vrod_plan():
    """세로 막대(Q 가 원점, +y 가 P)"""
    return bar(HL, W_VR, R_VR, True).difference(unary_union([K.turn_hole(0, 0), K.fit_hole(0, HL)]))


def srod_plan():
    """측면 막대(E 가 원점, +y 가 C)"""
    return bar(HL, W_SR, R_SR, True).difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, HL)]))


def pbar_plan():
    """평행 막대(P 가 원점, +x 가 C)"""
    return bar(PC, W_PB, R_PB).difference(unary_union([K.turn_hole(0, 0), K.fit_hole(PC, 0)]))


def head_box():
    return box(-HD_HW + 2, -XH_HH + 2, HD_HW - 2, XH_HH - 2).buffer(2.0, 8)


def piston_box():
    w, t, b = XH_HW - 1.5, PS_TOP, PS_TOP - PS_H
    g = Polygon([(-ROD_W / 2, t), (ROD_W / 2, t), (w, t - PS_SH), (w, b), (-w, b), (-w, t - PS_SH)])
    return g.buffer(-1.0, 8).buffer(1.0, 8)


def head_plan():
    """십자머리 + 피스톤 막대 + 피스톤(C 가 원점)"""
    rod = box(-ROD_W / 2, PS_TOP - 0.5, ROD_W / 2, -XH_HH + 1)
    gus = Polygon([(-GUS_W, -XH_HH + 1), (GUS_W, -XH_HH + 1), (ROD_W / 2, -XH_HH - GUS_H), (-ROD_W / 2, -XH_HH - GUS_H)])
    return unary_union([head_box(), rod, piston_box(), gus]).difference(K.turn_hole(0, 0))


def wall_plan():
    """안내틀 앞판(실린더 바닥은 뒤를 얇게 해서 따로)"""
    return unary_union([box(LW_X0, CAP_Y0, WALL_L, LW_Y1), box(WALL_R, CAP_Y0, RW_X1, RW_Y1),
                        box(*P_L), box(*P_L2), box(*P_R1), box(*P_R2)])


def cap_plan():
    return box(WALL_L - 0.1, CAP_Y0, WALL_R + 0.1, CAP_Y1)


def legs_plan():
    return unary_union([box(*P_L), box(*P_L2), box(*P_R1), box(*P_R2)])


def peg_xy():
    return [K.hole(h) for h in H_FR]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def lever_local():
    m = K.prism(lever_plan(), Z10, Z11)
    m += cyl(HUB_R, Z11 - 0.01, Z_HUB) - cyl(K.TURN_D / 2, 0, Z_HUB + 1)
    post = (HAND_X, HAND_Y)
    m += cyl(H_POST / 2, Z11 - 0.01, Z_HEND, post, 128)
    return m - cyl(K.FIT_D / 2, Z_HEND - SK_HA, Z_HEND + 1, post)


@lru_cache(None)
def arm_local():
    m = K.prism(arm_plan(), Z10, Z11)
    return m + (cyl(BOSS_R, Z11 - 0.01, Z_BOSS) - cyl(K.TURN_D / 2, 0, Z_BOSS + 1))


@lru_cache(None)
def vrod_local():
    return K.prism(vrod_plan(), Z20, Z21)


@lru_cache(None)
def srod_local():
    return K.prism(srod_plan(), Z20, Z21)


@lru_cache(None)
def pbar_local():
    return K.prism(pbar_plan(), Z30, Z31)


@lru_cache(None)
def head_local():
    """앞면이 평평(뽑을 때 바닥). 막대는 앞쪽만 얇게, 피스톤은 뒤로 받침 턱(측면 막대에 닿아 막대가 더 안 휨)"""
    thin = box(-ROD_W / 2 - 0.01, PS_TOP + 0.01, ROD_W / 2 + 0.01, -XH_HH - 0.01)
    m = K.prism(head_plan(), Z40, Z41) - K.prism(thin, Z40 - 1, Z41 - ROD_T)
    return m + K.prism(piston_box(), Z_PAD, Z40 + 0.01)


@lru_cache(None)
def guide_asm():
    m = K.prism(wall_plan(), Z40, ZW1) + K.prism(legs_plan(), 0.0, Z40 + 0.01) + K.prism(cap_plan(), ZCAP, ZW1)
    m += K.prism(box(WALL_R, CAP_Y0, RW_X1, RW_Y1), ZR, Z40 + 0.01)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in peg_xy()]), -1.0, ZW1 + 1.0)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


@lru_cache(None)
def statics():
    holes = [OO, FF, ST, *peg_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "안내틀": guide_asm(),
         "레버 축 꼬치": sk(OO, -K.BOARD_T - O_BACK, -K.BOARD_T - O_BACK + SK_O), "레버 축 뒤 고리": ring(OO, 0.0), "레버 축 앞 고리": ring(OO, Z_HUB + 0.1),
         "흔들 축 꼬치": board_sk(FF, SK_F), "흔들 축 뒤 고리": ring(FF, 0.0), "흔들 축 앞 고리": ring(FF, Z_BOSS + 0.1),
         "멈춤 꼬치": board_sk(ST, SK_ST)}
    for h, c in zip(H_FR, peg_xy()):
        d[f"틀 꼬치 {h}"] = board_sk(c, SK_FR)
    return d


def place(m, ang, c):
    return m.rotate((0, 0, ang)).translate((c[0], c[1], 0))


def hand_at(phi):
    c, s_ = math.cos(phi * DEG), math.sin(phi * DEG)
    return (OO[0] + HAND_X * c - HAND_Y * s_, OO[1] + HAND_X * s_ + HAND_Y * c)


ZS1, ZS2, ZS3 = Z11 + 0.05, Z21 + 0.1, Z31 + 0.1       # 층 사이 고리의 뒤 면


def movers(phi):
    s = state(phi)
    Q, E, P, C = (s[k] for k in ("Q", "E", "P", "C"))
    hc = hand_at(phi)
    return {"측면 레버": place(lever_local(), phi, OO), "손잡이 속심": sk(hc, Z_HEND - SK_HA, Z_HEND),
            "흔들 축 팔": place(arm_local(), s["arm"], FF), "세로 막대": place(vrod_local(), s["up"], Q),
            "측면 막대": place(srod_local(), s["sd"], E), "평행 막대": place(pbar_local(), s["pb"], P),
            "십자머리": place(head_local(), 0.0, C),
            "Q 핀": sk(Q, Z_P0, Z_P0 + SK_Q), "E 핀": sk(E, Z_P0, Z_P0 + SK_Q), "P 핀": sk(P, Z_P0, Z_P0 + SK_P), "C 핀": sk(C, Z_C0, Z_C0 + SK_C),
            "Q 핀 사이 고리": ring(Q, ZS1), "E 핀 사이 고리": ring(E, ZS1), "P 핀 첫 사이 고리": ring(P, ZS1),
            "Q 핀 앞 고리": ring(Q, ZS2), "E 핀 앞 고리": ring(E, ZS2), "P 핀 둘째 사이 고리": ring(P, ZS2), "C 핀 첫 사이 고리": ring(C, ZS2),
            "P 핀 앞 고리": ring(P, ZS3), "C 핀 둘째 사이 고리": ring(C, ZS3), "C 핀 앞 고리": ring(C, Z41 + 0.2)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="336-lever.stl", label="측면 레버(손잡이 기둥과 축 통이 한 몸)", count=1, make=lambda: flat_make(lever_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="336-arm.stl", label="흔들 축 팔(둥근 흔들 축 통이 한 몸)", count=1, make=lambda: flat_make(arm_local()), pose="평평한 뒷면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="336-vrod.stl", label="세로 막대(위 구멍이 좁은 것)", count=1, make=lambda: flat_make(vrod_local()), pose=FLAT),
    dict(file="336-srod.stl", label="측면 막대(두 구멍이 넓은 긴 막대)", count=1, make=lambda: flat_make(srod_local()), pose=FLAT),
    dict(file="336-pbar.stl", label="평행 막대(짧은 막대)", count=1, make=lambda: flat_make(pbar_local()), pose=FLAT),
    dict(file="336-head.stl", label="십자머리(피스톤 막대와 피스톤이 한 몸)", count=1, make=lambda: flat_make(head_local().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 피스톤의 턱이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="336-guide.stl", label="안내틀(실린더와 곧은 자, 받침 다리가 한 몸)", count=1, make=lambda: flat_make(guide_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 받침 다리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use="레버 축 꼬치", at=[H_O]),
    dict(len=SK_F, count=1, use="흔들 축 꼬치", at=[H_F]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치", at=[H_ST]),
    dict(len=SK_Q, count=2, use="레버의 핀 꼬치", at=["Q", "E"]),
    dict(len=SK_P, count=1, use="팔과 세로 막대를 잇는 핀 꼬치", at=["P"]),
    dict(len=SK_C, count=1, use="십자머리 핀 꼬치", at=["C"]),
    dict(len=SK_HA, count=1, use="손잡이 속심 꼬치", at=["손잡이 기둥"]),
    dict(len=SK_FR, count=len(H_FR), use="안내틀 꼬치", at=list(H_FR)),
]
RINGS = {2: 14, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="측면 레버를 흔들면 세로 막대가 따라 올라가고, 그 위 끝을 흔들 축 팔이 붙잡아 살짝 돌려요. 세로 막대, 평행 막대, 측면 막대, 레버가 늘 평행사변형이라 "
              "십자머리는 옆으로 거의 안 흔들리고 곧게 오르내려요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 뒤판 {H_O} 구멍에 {SK_O} mm 꼬치를 뒤로 {O_BACK:g} mm 나오게, {H_F} 구멍에 {SK_F} mm 꼬치를 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 1개씩 밀어 넣어요. {H_ST} 구멍에는 15 mm 꼬치를 꽂아요.",
        f"책상에서 핀을 심어요. 15 mm 꼬치를 레버의 좁은 구멍 둘에 뒷면과 나란하게 꽂아요. 25 mm 꼬치는 세로 막대의 좁은 구멍에 뒤로 {Z20 - Z_P0:.0f} mm, 평행 막대의 좁은 구멍에 뒤로 {Z30 - Z_C0:.0f} mm 나오게 꽂고, 25 mm 꼬치 1개는 손잡이 기둥에 끝까지 꽂아요.",
        f"레버를 {H_O} 꼬치에 끼우고 앞에 2 mm 멈춤 고리를 끼워요. 레버의 두 핀에도 2 mm 멈춤 고리를 1개씩 끼워요.",
        f"흔들 축 팔을 둥근 통이 앞으로 오게 {H_F} 꼬치에 끼우고 앞에 2 mm 멈춤 고리를 끼워요. 세로 막대 핀의 뒤쪽에 2 mm 멈춤 고리 1개를 끼워 둬요.",
        "세로 막대의 뒤로 나온 핀을 팔 끝 구멍에 넣고, 아래 구멍은 레버 가운데 핀에 끼워요. 측면 막대의 아래 구멍은 레버 끝 핀에 끼우고, 두 핀에 2 mm 멈춤 고리를 1개씩 끼워요.",
        "세로 막대의 핀과 평행 막대의 뒤로 나온 핀에 2 mm 멈춤 고리를 1개씩 끼워요. 평행 막대의 뒤 핀을 측면 막대 위 구멍에, 넓은 구멍을 세로 막대 핀에 끼우고, 그 핀 앞에 2 mm 멈춤 고리를 끼워요.",
        "평행 막대 핀의 앞쪽에 2 mm 멈춤 고리, 십자머리, 2 mm 멈춤 고리를 차례로 끼워요. 피스톤이 아래로 늘어져요.",
        f"안내틀의 실린더 속에 피스톤이 오게 대고 {SK_FR} mm 꼬치 {len(H_FR)}개를 {', '.join(H_FR)} 구멍에 앞에서 꽂아요.",
        "왼쪽 손잡이 기둥을 앞쪽 끝에서 잡고 천천히 올렸다 내렸다 해요. 십자머리가 오른쪽 긴 벽(곧은 자)과 같은 틈을 지키며 곧게 오르내려요.",
    ],
    ask=["레버 끝 핀은 둥근 길을 그리는데 그 위의 십자머리는 왜 곧게 올라갈까요? 오른쪽 긴 벽과의 틈을 눈으로 따라가 봐요.",
         "맨 위 흔들 축 팔을 빼면 평행사변형과 십자머리는 어떻게 될까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 배에서는 피스톤이 십자머리를 밀어 레버를 흔들지만, 여기서는 레버의 왼쪽 손잡이를 손으로 흔들어요.",
        f"구멍 격자에 맞춰 레버 축은 {H_O}, 흔들 축은 {H_F}로 옮겼어요. 레버의 두 핀({OQ:g}, {OE:g} mm)과 평행 막대({PC:g} mm)는 원본 모델과 같고, 세로 막대와 측면 막대는 100 mm를 {HL:g} mm로 줄이고 흔들 축 팔은 30 mm를 {RF:g} mm로 늘였어요.",
        f"레버는 수평보다 {-PHI_HI:g}도에서 {-PHI_LO:g}도 아래 사이를 흔들려요(모델은 4도에서 20도). 십자머리는 {STROKE:.0f} mm 오르내려요. 아래는 레버 끝이 바닥판에, 위는 레버의 귀가 {H_ST} 멈춤 꼬치에 닿아 멈춰요.",
        "판화 밖에 있는 레버 왼쪽의 크랭크 쪽은 손잡이 꼬리로 바꿨어요.",
        "흔들 축을 받치던 긴 기둥은 빼고 뒤판 꼬치를 축으로 써요. 흔들 축은 팔에 붙은 둥근 통이 꼬치 둘레를 도는 것으로 보여요.",
        "실린더는 둥근 통 대신 앞이 트인 두 벽과 바닥이에요. 누르개는 뺐어요. 벽은 피스톤에 닿지 않아요(한쪽 틈 1.5 mm). 곧게 움직이게 하는 것은 벽이 아니라 막대들이에요.",
        "오른쪽 긴 벽(곧은 자)은 모델에 없어요. 십자머리가 곧게 가는지 눈으로 견주려고 더했어요.",
        "앞뒤 차례를 바꿨어요. 모델은 십자머리가 맨 뒤지만, 곧게 움직이는 것이 잘 보이게 맨 앞에 두었어요. 평행 막대는 그 바로 뒤예요.",
        "피스톤 뒤에는 턱을 붙였어요. 피스톤을 뒤로 눌러도 측면 막대에 닿아 가는 막대가 부러지지 않아요.",
        "핀 구멍에는 조금씩 놀이가 있어 십자머리가 1 mm 안쪽으로 흔들릴 수 있어요.",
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
    for nm, m, pl in (("lever", lever_local(), lever_plan()), ("arm", arm_local(), arm_plan()), ("vrod", vrod_local(), vrod_plan()),
                      ("srod", srod_local(), srod_plan()), ("pbar", pbar_local(), pbar_plan()), ("head", head_local(), head_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


def _angles(phi):
    s = state(phi)
    return {"lever": phi, "arm": s["arm"], "vrod": s["up"], "srod": s["sd"], "pbar": s["pb"], "head": 0.0, "fix": 0.0}


BODIES = ["lever", "vrod", "srod", "arm", "pbar"]


def statics_solve(phi, extra, sign):
    """평면 평형: 다섯 몸(레버, 세로 막대, 측면 막대, 팔, 평행 막대)의 핀 힘 14개와 레버에 거는 돌림힘 하나. extra: 십자머리에 아래(sign=+1) 또는 위(-1)로 더 거는 짐 N.
    돌려줌 (레버에 거는 돌림힘 N mm, {핀: 힘 크기 N})"""
    s, W, ang = state(phi), weights(), _angles(phi)
    at = {"lever": OO, "arm": FF, "vrod": s["Q"], "srod": s["E"], "pbar": s["P"]}
    com = lambda b: np.array(at[b]) + (lambda c, a: np.array([c[0] * math.cos(a) - c[1] * math.sin(a), c[0] * math.sin(a) + c[1] * math.cos(a)]))(W[b][1], ang[b] * DEG)  # noqa: E731
    joints = [("O", "lever", None, OO), ("Q", "lever", "vrod", s["Q"]), ("E", "lever", "srod", s["E"]), ("F", "arm", None, FF),
              ("Pa", "arm", "vrod", s["P"]), ("Pb", "pbar", "vrod", s["P"]), ("C", "pbar", "srod", s["C"])]
    M, rhs = np.zeros((15, 15)), np.zeros(15)
    for j, (_, a, b, p) in enumerate(joints):
        for body, sg in ((a, 1.0), (b, -1.0)):
            if body is None:
                continue
            i = 3 * BODIES.index(body)
            M[i, 2 * j] += sg
            M[i + 1, 2 * j + 1] += sg
            M[i + 2, 2 * j] += -sg * p[1]
            M[i + 2, 2 * j + 1] += sg * p[0]
    M[3 * BODIES.index("lever") + 2, 14] = 1.0
    loads = [(b, W[b][0], com(b)) for b in BODIES]
    loads.append(("pbar", W["head"][0] + sign * extra, np.array(s["C"])))
    for b, w, c in loads:
        i = 3 * BODIES.index(b)
        rhs[i + 1] += w
        rhs[i + 2] += w * c[0]
    q = np.linalg.solve(M, rhs)
    f = {n: float(np.hypot(q[2 * j], q[2 * j + 1])) for j, (n, *_) in enumerate(joints)}
    f["H"] = W["head"][0] + extra
    return float(q[14]), f


PINS = [("Q", "lever", "vrod"), ("E", "lever", "srod"), ("F", "arm", "fix"), ("Pa", "arm", "vrod"), ("Pb", "pbar", "vrod"), ("C", "pbar", "srod"), ("H", "pbar", "head")]


def torque_need(mu, extra=1.0):
    """레버를 천천히 돌리는 데 드는 돌림힘 N mm(축 O의 마찰은 빼고: 따로 셈): 무게 + 십자머리의 1 N 짐 + 움직이는 핀 마찰. (가장 큰 돌림힘, 그때 축에 걸리는 힘)"""
    worst, at_o = 0.0, 0.0
    for phi in np.arange(PHI_LO, PHI_HI + 0.01, 1.0):
        a0, a1 = _angles(phi - 0.05), _angles(phi + 0.05)
        rate = {k: ((a1[k] - a0[k] + 180) % 360 - 180) / 0.1 for k in a0}
        for way in (1.0, -1.0):                                               # 올릴 때(짐은 아래로), 내릴 때(짐은 위로)
            T, f = statics_solve(float(phi), extra, way)
            drive = way * T
            fric = sum(mu * f[n] * K.TURN_D / 2 * abs(rate[a] - rate[b]) for n, a, b in PINS)
            need = max(drive, 0.0) + fric
            if need > worst:
                worst, at_o = need, f["O"]
    return worst, at_o


J_A = X.Journal((Z10, Z10 + 2.0), (Z_HUB - 2.0, Z_HUB), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands():
    d = (HAND_Y / HAND_R, HAND_X / HAND_R, 0.0)                              # 손잡이가 축 둘레로 내려가는 쪽
    d = (d[0], d[1], 0.0) if d[1] < 0 else (-d[0], -d[1], 0.0)
    return X.pushes((HAND_X, HAND_Y, Z_HEND - 7.5), (HAND_X, HAND_Y, Z_HEND), d)


def hand_table():
    out = {}
    for mu in X.MUS:
        T, fa = torque_need(mu)
        out[mu] = X.turn_need(J_A, mu, hands(), loads=[((0.0, -fa, 0.0), (0.0, 0.0, (Z10 + Z11) / 2))], torque=T)
    return out


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)               # noqa: E731
    sk_w = math.pi * d ** 3 / 32
    mid1, mid2, mid3, mid4 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2, (Z40 + Z41) / 2
    stop_r = ST[0] - OO[0]
    push = 10.0
    out = [("레버 축 꼬치(손잡이를 10 뉴턴으로 밀어 멈춤에 닿았을 때)", (push * (Z_HEND - 7.5) + push * HAND_R / stop_r * mid1) / sk_w, X.LIM_SK),
           ("레버 축 꼬치(레버를 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("레버 축 꼬치(끝을 50 뉴턴으로 들어 올려 멈춤에 닿았을 때)", X.skewer(H * (OE / stop_r - 1), mid1, d, "외팔"), X.LIM_SK),
           ("멈춤 꼬치(끝을 50 뉴턴으로 들어 올릴 때)", X.skewer(H * OE / stop_r, mid1, d, "외팔"), X.LIM_SK),
           ("흔들 축 꼬치(팔을 50 뉴턴으로 당길 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("첫째와 둘째 층을 잇는 핀(50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("둘째와 셋째 층을 잇는 핀(50 뉴턴)", X.skewer(H, mid3 - mid2, d, "외팔"), X.LIM_SK),
           ("십자머리 핀(십자머리를 50 뉴턴으로 누를 때)", X.skewer(H, mid4 - mid3, d, "외팔"), X.LIM_SK),
           ("손잡이 기둥 밑동(10 뉴턴, 속심은 안 셈)", push * (Z_HEND - 7.5 - Z11) / tube(H_POST, K.FIT_D), X.LIM_X)]
    for nm, L_, w, t in (("흔들 축 팔", RF, W_ARM, Z11 - Z10), ("세로 막대", HL, W_VR, Z21 - Z20), ("측면 막대", HL, W_SR, Z21 - Z20), ("평행 막대", PC, W_PB, Z31 - Z30)):
        out.append((f"{nm} 앞뒤 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * L_ / 4 / (w * t ** 2 / 6), X.LIM_P))
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((w - K.TURN_D) * t), X.LIM_P))
    # 피스톤을 앞에서 뒤로 누르면 뒤의 턱이 측면 막대에 닿아 멈춤: 그만큼만 휨
    arm, dz = -(PS_TOP - PS_H / 2) - XH_HH, Z_PAD - Z21
    out.append((f"피스톤 막대 앞뒤 굽힘(피스톤을 뒤로 눌러 턱이 측면 막대에 닿을 때까지 {dz:.1f} mm 휨)", 1.5 * X.E_HI * ROD_T * dz / arm ** 2, X.LIM_P))
    out.append(("피스톤 막대 옆 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * arm / 4 / (ROD_T * ROD_W ** 2 / 6), X.LIM_P))
    out.append(("피스톤 막대 당김(50 뉴턴)", H / (ROD_W * ROD_T), X.LIM_P))
    zb = (RW_X1 - WALL_R) * (ZW1 - Z40) ** 2 / 6
    out.append(("오른쪽 긴 벽(받침 다리 사이 가운데를 50 뉴턴으로 누를 때)", H * (P_R2[1] - P_R1[3]) / 4 / zb, X.LIM_P))
    lw, lc = P_L[1] - (CAP_Y0 + CAP_Y1) / 2, P_R1[0] - (LW_X0 + WALL_L) / 2
    kw = (WALL_L - LW_X0) * (ZW1 - Z40) ** 3 / 12 / lw ** 3
    kc = (CAP_Y1 - CAP_Y0) * (ZW1 - ZCAP) ** 3 / 12 / lc ** 3
    out.append(("실린더 왼쪽 벽 아래(50 뉴턴으로 뒤로 누를 때, 바닥이 오른쪽 벽과 나누어 받음)", H * kw / (kw + kc) * lw / ((WALL_L - LW_X0) * (ZW1 - Z40) ** 2 / 6), X.LIM_P))
    out.append(("실린더 바닥(같은 힘의 나눠 받는 몫)", H * kc / (kw + kc) * (P_R1[0] - WALL_L) / ((CAP_Y1 - CAP_Y0) * (ZW1 - ZCAP) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, ZW1) for x, y in ((LW_X0, CAP_Y0), (LW_X0, LW_Y1), (P_L2[0], P_L2[3]), (RW_X1, CAP_Y0), (RW_X1, RW_Y1), (WALL_R, (P_R1[3] + P_R2[1]) / 2))]
    return X.anchor_pull(legs_plan(), peg_xy(), {"안내틀 앞면": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    r_ = circ(K.RING_OD / 2)
    at = lambda y: affinity.translate(r_, 0.0, y)                              # noqa: E731
    return {"측면 레버": ("W", fat(lever_plan(False)), Z11),
            "레버 축 통": ("W", fat(circ(HUB_R)), Z_HUB),
            "손잡이 기둥": ("W", fat(circ(H_POST / 2, (HAND_X, HAND_Y))), Z_HEND),
            "흔들 축 팔": ("A", fat(arm_eyes()), Z11),
            "흔들 축 통": ("A", fat(circ(BOSS_R)), Z_BOSS),
            "세로 막대": ("V", fat(bar(HL, W_VR, R_VR, True)), Z21),
            "세로 막대의 고리": ("V", fat(unary_union([at(0.0), at(HL)])), ZS2 + 2.0),
            "측면 막대": ("S", fat(bar(HL, W_SR, R_SR, True)), Z21),
            "측면 막대의 고리": ("S", fat(at(0.0)), ZS2 + 2.0),
            "평행 막대": ("B", fat(bar(PC, W_PB, R_PB)), Z31),
            "평행 막대의 고리": ("B", fat(unary_union([r_, affinity.translate(r_, PC, 0.0)])), ZS3 + 2.0),
            "십자머리": ("H", fat(head_plan()), Z41),
            "C 핀 앞 고리": ("H", fat(r_), Z41 + 2.2),
            "실린더 왼쪽 벽": ("fix", fat(box(LW_X0, CAP_Y0, WALL_L, LW_Y1)), ZW1),
            "실린더 바닥": ("fix", fat(cap_plan()), ZW1),
            "오른쪽 긴 벽": ("fix", fat(box(WALL_R, CAP_Y0, RW_X1, RW_Y1)), ZW1),
            "왼쪽 받침 다리": ("fix", fat(unary_union([box(*P_L), box(*P_L2)])), ZW1),
            "오른쪽 아래 다리": ("fix", fat(box(*P_R1)), ZW1),
            "오른쪽 위 다리": ("fix", fat(box(*P_R2)), ZW1),
            "멈춤 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, ST)), -K.BOARD_T + SK_ST),
            "흔들 축 고리": ("fix", fat(circ(K.RING_OD / 2, FF)), Z_BOSS + 2.1),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


PIN_R = 11.0                                          # 핀으로 이어진 짝에서 빼는 핀 가운데 둘레 반지름(n157 과 같음)


def joints():
    """핀으로 이어진 짝 [(가, 나, 핀 이름, 가의 제 좌표에서 핀 자리, 나의 제 좌표에서 핀 자리)]"""
    q, e, c0 = (OQ, 0.0), (OE, 0.0), (0.0, 0.0)
    out = [("측면 레버", n, "Q", q, c0) for n in ("세로 막대", "세로 막대의 고리")]
    out += [("측면 레버", n, "E", e, c0) for n in ("측면 막대", "측면 막대의 고리")]
    out += [("흔들 축 팔", n, "P", (RF, 0.0), (0.0, HL)) for n in ("세로 막대", "세로 막대의 고리")]
    out += [("흔들 축 팔", n, "P", (RF, 0.0), c0) for n in ("평행 막대", "평행 막대의 고리")]
    out += [(a, b, "P", c0, (0.0, HL)) for a in ("평행 막대", "평행 막대의 고리") for b in ("세로 막대", "세로 막대의 고리")]
    out += [(a, "측면 막대", "C", (PC, 0.0), (0.0, HL)) for a in ("평행 막대", "평행 막대의 고리")]
    out += [(a, b, "C", c0, (PC, 0.0)) for a in ("십자머리", "C 핀 앞 고리") for b in ("평행 막대", "평행 막대의 고리")]
    out += [(a, "측면 막대", "C", c0, (0.0, HL)) for a in ("십자머리", "C 핀 앞 고리")]
    return out


def cut_bodies(k, e):
    """k 번째 핀 짝: 두 몸에서 핀 가운데 둘레 반지름 PIN_R 만 잘라 낸 것"""
    a, b, _, pa, pb = joints()[k]
    B = pinch_bodies(e)
    return {n: (B[n][0], B[n][1].difference(circ(PIN_R, p, 96)), B[n][2]) for n, p in ((a, pa), (b, pb))}


def joint_list():
    """잘라 내고도 남는 살이 있는 핀 짝의 번호(고리는 통째로 핀 둘레 안이면 남는 것이 없음)"""
    return [k for k in range(len(joints())) if all(g.area > 1.0 for _, g, _ in cut_bodies(k, 0.0).values())]


def pinch_skip():
    out = {frozenset((a, b)): "핀 둘레만 빼고 따로 셈" for a, b, *_ in joints()}
    out[frozenset(("흔들 축 팔", "흔들 축 고리"))] = "제 축의 멈춤 고리"
    return out


def _fn(t, e):
    s = state(t)
    return {"W": (t, OO), "A": (s["arm"], FF), "V": (s["up"], s["Q"]), "S": (s["sd"], s["E"]), "B": (s["pb"], s["P"]), "H": (0.0, s["C"])}


def _pinch(bodies, skip, groups):
    path = X.Path("손잡이를 끝에서 끝까지 흔듦", _fn, PHI_LO, PHI_HI, "swing", hand=[("W", (HAND_X, HAND_Y))], same="막대 길이(핀 사이)로 정해지고 뽑기 오차에 안 바뀜")
    why = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"
    return X.Pinch(bodies, [path], skip=skip, no_play={g: why for g in groups})


@lru_cache(None)
def nip():
    return _pinch(pinch_bodies, pinch_skip(), "WAVSBH")


@lru_cache(None)
def joint_nip(k):
    groups = [g for g, _, _ in cut_bodies(k, 0.0).values()]
    return _pinch(lambda e: cut_bodies(k, e), {}, [g for g in groups if g != "fix"])


def joint_values(J):
    """핀 짝마다 (이름, 지름 16 의 가장 센 힘, 가는 손가락의 가장 센 힘, 통과)"""
    out = []
    for k in joint_list():
        r = joint_nip(k).merge([J[f"joint_nip({k}).run(0, 1)"]])
        a, b, pin = joints()[k][:3]
        out.append((f"{a}~{b}({pin})", r["F16"], r["F10"], r["ok"], r["text"]))
    return out


# ═════════════════ 검사 ═════════════════
def seen():
    def along(kind, x_off, ys):
        def f(phi):
            s = state(phi)
            c, a = {"vr": (s["Q"], s["up"]), "sr": (s["E"], s["sd"]), "arm": (FF, s["arm"]), "pb": (s["P"], s["pb"])}[kind]
            z = {"vr": Z21, "sr": Z21, "arm": Z11, "pb": Z31}[kind] + 0.05
            out = []
            for x in x_off:
                for y in ys:
                    q = mv(Point(x, y), a, c)
                    out.append(np.array([q.x, q.y, z]))
            return out
        return f

    def head(phi):
        C = state(phi)["C"]
        return [np.array([C[0] + x, C[1] + y, Z41 + 0.05]) for x in (-5.0, 0.0, 5.0) for y in (-5.0, 5.0)]

    def pis(phi):
        C = state(phi)["C"]
        return [np.array([C[0] + x, C[1] + y, Z41 + 0.05]) for x in (-8.0, -4.0, 4.0, 8.0) for y in np.arange(PS_TOP - PS_H + 2, PS_TOP - 1, 4.0)]

    def solids(phi):
        return [m for k, m in {**statics(), **movers(phi)}.items() if k not in ("뒤판", "바닥판")]
    center = (OO[0] + 50 * (-0.15 + 1.09), OO[1] + 50 * (1.72 - 1.11), 15.0)
    eye = X.model_eye((1.2, 1.8, 6.0), (-0.15, 1.72, 0.25), center, 50.0)
    items = {"세로 막대": along("vr", (-3.6, 3.6), np.arange(10.0, HL - 8, 8.0)), "측면 막대": along("sr", (-6.5, 6.5), np.arange(12.0, HL - 8, 8.0)),
             "흔들 축 팔": along("arm", np.arange(8.0, RF - 6, 5.0), (-2.8, 2.8)), "평행 막대": along("pb", np.arange(8.0, PC - 6, 6.0), (-2.8, 2.8)),
             "십자머리": head, "피스톤": pis}
    return X.seen(items, solids, [float(a) for a in np.linspace(PHI_LO, PHI_HI, 5)], eye)


def play_dev():
    """핀 구멍 놀음(반지름 (도는 구멍 - 꼬치) / 2)만큼 막대 길이가 늘거나 줄 때 십자머리가 곧은 선에서 벗어나는 가장 큰 값 mm"""
    p, worst = (K.TURN_D - K.SKEWER_D) / 2, 0.0
    for phi in POSES:
        for dh in (-p, p):
            for dr in (-p, p):
                for ds in (-p, p):
                    for dp in (-p, p):
                        worst = max(worst, abs(state(phi, dh, dr, ds, dp)["C"][0] - EX))
    return worst


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_O, H_F, H_ST, *H_FR]
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 안내틀이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and legs_plan().bounds[1] >= K.BASE_TOP
             and all(legs_plan().contains(K.fit_hole(*c).buffer(K.MIN_WALL)) for c in peg_xy()),
             f"레버 축 {H_O}, 흔들 축 {H_F}, 멈춤 {H_ST}, 안내틀 {', '.join(H_FR)}. 안내틀 아래 끝 {legs_plan().bounds[1]:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g}, 십자머리 위 끝 {CY_HI + XH_HH:.1f}")
    dev = max(abs(s["C"][0] - EX) for s in FINE)
    arc = max(s["E"][0] for s in FINE) - min(s["E"][0] for s in FINE)
    rows.add("요점: 레버 끝 핀은 둥근 길인데 그 위의 십자머리 핀은 곧은 길", dev < 0.3 and arc > 7,
             f"십자머리 핀이 곧은 선에서 벗어남 {dev:.2f} mm, 레버 끝 핀은 좌우로 {arc:.1f} mm 둥글게 감. 오르내림 {STROKE:.1f} mm(레버 각 수평 아래 {-PHI_HI:g}도에서 {-PHI_LO:g}도)")
    lens = max(max(abs(math.dist(s["Q"], s["P"]) - HL), abs(math.dist(FF, s["P"]) - RF), abs(math.dist(s["E"], s["C"]) - HL), abs(math.dist(s["P"], s["C"]) - PC),
                   abs((s["up"] - s["sd"])), abs(s["pb"] - s["phi"])) for s in FINE)
    mid = max(abs((s["Q"][0] + SS * (s["P"][0] - s["Q"][0]) - OO[0]) * (s["C"][1] - OO[1]) - (s["Q"][1] + SS * (s["P"][1] - s["Q"][1]) - OO[1]) * (s["C"][0] - OO[0])) for s in FINE)
    rows.add("요점: 평행사변형(세로 막대와 측면 막대, 평행 막대와 레버가 늘 평행)이고 배수가 2.5", lens < 1e-6 and abs(KK - 2.5) < 1e-9 and mid < 1e-6,
             f"길이와 각 어긋남 {lens:.6f}, 평행 막대 {PC:g} = 레버 두 핀 사이, 배수 {KK:g}. 세로 막대의 {SS * HL:.1f} mm 점, 레버 축, 십자머리가 늘 한 줄(어긋남 {mid:.6f})")
    sw = max(s["arm"] % 360 for s in FINE) - min(s["arm"] % 360 for s in FINE)
    pmove = max(s["P"][1] for s in FINE) - min(s["P"][1] for s in FINE)
    rows.add("요점: 흔들 축 팔이 눈에 띄게 흔들림", sw >= 12 and pmove >= 10, f"팔 각 {sw:.0f}도 흔들림, 팔 끝이 위아래로 {pmove:.1f} mm")
    pd = play_dev()
    rows.add("핀 놀음을 넣어도 십자머리가 벽에 안 닿음", pd + 0.3 < GAP, f"놀음 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm 씩이면 옆으로 최대 {pd:.2f} mm, 벽 틈 {GAP:g}(뽑기 오차 몫 0.3 을 남김)")
    pb = [CY_LO + PS_TOP - PS_H, CY_HI + PS_TOP]
    rows.add("피스톤은 실린더 바닥에 안 닿고 위아래로 오감", pb[0] - CAP_Y1 >= 1.0 and pb[1] < LW_Y1,
             f"피스톤 아래 끝 가장 낮을 때 {pb[0]:.1f}(바닥 {CAP_Y1:g}), 위 끝 가장 높을 때 {pb[1]:.1f}")
    # 피스톤 뒤 턱이 늘 측면 막대 앞에 있음
    area = min(mv(piston_box(), 0.0, s["C"]).intersection(mv(bar(HL, W_SR, R_SR, True), s["sd"], s["E"])).area for s in FINE[::20])
    rows.add("피스톤 뒤 턱 바로 뒤에 늘 측면 막대가 있음", area >= 40 and abs(Z_PAD - Z21 - 1.2) < 1e-9, f"앞에서 보아 겹치는 넓이 최소 {area:.0f} 제곱 mm, 앞뒤 틈 {Z_PAD - Z21:.1f} mm")
    # 멈춤: 모양이 막음
    lo, hi = place(lever_local(), PHI_LO - 0.6, OO), place(lever_local(), PHI_HI + 0.6, OO)
    S0 = statics()
    stop_lo, stop_hi = X.hit(lo, S0["바닥판"]), X.hit(hi, S0["멈춤 꼬치"])
    rows.add("흔드는 각의 두 끝에서 멈춤: 아래는 바닥판, 위는 멈춤 꼬치", stop_lo > 0.1 and stop_hi > 0.1,
             f"끝 각을 0.6도 넘기면 바닥판과 {stop_lo:.1f}, 멈춤 꼬치와 {stop_hi:.1f} 세제곱 mm 겹침(막힘). 끝 동그라미 반지름 {END_R:.2f}, 귀 높이 {EAR_W:.2f}")
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", HAND_R >= 18 and Z_HEND >= max(Z_C0 + SK_C, ZW1) + 8, f"반지름 {HAND_R:.0f} mm, 앞 끝 {Z_HEND:g}, 다른 것의 가장 앞 {max(Z_C0 + SK_C, ZW1):g}")
    worst = (99.0, "")
    for a in POSES:
        others = {k: v for k, v in {**S0, **movers(a)}.items() if k not in ("측면 레버", "손잡이 속심")}
        others["레버 몸"] = K.prism(lever_plan(), Z10, Z11).rotate((0, 0, a)).translate((OO[0], OO[1], 0))
        g = X.finger_gap(hand_at(a), H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐", worst[0] >= X.FING_NEED, f"가장 가까운 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    rows.add(*X.lock_row({"측면 레버": X.turn_lock(J_A, hands())}))
    rows.add(*X.hand_row({"손잡이 흔들기(1 뉴턴 짐은 십자머리에)": hand_table()}))
    jj = [f"joint_nip({k}).run(0, 1)" for k in joint_list()]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *jj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 레버와 바닥, 막대와 막대, 피스톤과 실린더")
    jv = joint_values(J)
    rows.add(f"핀으로 이어진 짝의 손가락 끼임(핀 가운데 둘레 {PIN_R:g} mm 만 빼고, 공통 셈): 누르는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", all(v[3] for v in jv),
             "; ".join(f"{n} 지름 16 {a:.1f}, 가는 손가락 {b:.1f} 뉴턴" + ("" if ok else " 넘음(" + t[:200] + ")") for n, a, b, ok, t in jv))
    rows.stress(stress_rows(), note="손잡이를 흔드는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(2도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, a0, z = statics(), movers(PHI0), (0, 0, 1)
    todo = [*((k, S[k], z, 30) for k in ("레버 축 꼬치", "레버 축 뒤 고리", "흔들 축 꼬치", "흔들 축 뒤 고리", "멈춤 꼬치")),
            ("레버와 핀", a0["측면 레버"] + a0["Q 핀"] + a0["E 핀"] + a0["손잡이 속심"], z, 45), ("레버 축 앞 고리", S["레버 축 앞 고리"], z, 30),
            ("Q 핀 사이 고리", a0["Q 핀 사이 고리"], z, 25), ("E 핀 사이 고리", a0["E 핀 사이 고리"], z, 25),
            ("흔들 축 팔", a0["흔들 축 팔"], z, 30), ("흔들 축 앞 고리", S["흔들 축 앞 고리"], z, 30),
            ("세로 막대와 핀, 고리", a0["세로 막대"] + a0["P 핀"] + a0["P 핀 첫 사이 고리"], z, 30),
            ("측면 막대", a0["측면 막대"], z, 25), ("Q 핀 앞 고리", a0["Q 핀 앞 고리"], z, 20), ("E 핀 앞 고리", a0["E 핀 앞 고리"], z, 20),
            ("P 핀 둘째 사이 고리", a0["P 핀 둘째 사이 고리"], z, 20),
            ("평행 막대와 핀, 고리", a0["평행 막대"] + a0["C 핀"] + a0["C 핀 첫 사이 고리"], z, 30),
            ("P 핀 앞 고리", a0["P 핀 앞 고리"], z, 20), ("C 핀 둘째 사이 고리", a0["C 핀 둘째 사이 고리"], z, 20),
            ("십자머리", a0["십자머리"], z, 25), ("C 핀 앞 고리", a0["C 핀 앞 고리"], z, 20),
            ("안내틀", S["안내틀"], z, 45), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 40) for h in H_FR)]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"레버가 앞으로": X.first_stop(a0["측면 레버"], [S["레버 축 앞 고리"]]), "레버가 뒤로": X.first_stop(a0["측면 레버"], [S["레버 축 뒤 고리"]], (0, 0, -1)),
            "팔이 앞으로": X.first_stop(a0["흔들 축 팔"], [S["흔들 축 앞 고리"], a0["P 핀 첫 사이 고리"]]),
            "세로 막대가 앞으로": X.first_stop(a0["세로 막대"], [a0["Q 핀 앞 고리"], a0["P 핀 둘째 사이 고리"]]),
            "측면 막대가 앞으로": X.first_stop(a0["측면 막대"], [a0["E 핀 앞 고리"], a0["C 핀 첫 사이 고리"]]),
            "평행 막대가 앞으로": X.first_stop(a0["평행 막대"], [a0["P 핀 앞 고리"], a0["C 핀 둘째 사이 고리"]]),
            "십자머리가 앞으로": X.first_stop(a0["십자머리"], [a0["C 핀 앞 고리"]])}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 2.4 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"레버 축": SK_O - K.BOARD_T - O_BACK, "흔들 축": SK_F - K.BOARD_T, "멈춤": SK_ST - K.BOARD_T, "안내틀": SK_FR - K.BOARD_T, "움직이는 핀": Z_C0 + SK_C}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 40 mm 이내, 꼬치 끝이 다음 층에 안 걸림", all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 40
             and Z_P0 + SK_Q <= ZCAP - 2 and SK_F - K.BOARD_T <= Z30 - 1 and SK_ST - K.BOARD_T < Z20,
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()))
    rows.add("멈춤 고리 개수가 입체와 같음", sum(1 for k in [*S, *a0] if "고리" in k) == RINGS[2], f"2 mm 고리 {RINGS[2]}개")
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
COL = {"틀": ("#cbd5e1", "#475569"), "레버": ("#94a3b8", "#334155"), "황동": ("#fde047", "#854d0e"), "쇠": ("#bfdbfe", "#1e40af"), "머리": ("#fdba74", "#9a3412")}


def front(phi):
    """앞에서 본 모양(뒤에 있는 것부터). 키 → (모양, 색)"""
    s = state(phi)
    guide = unary_union([wall_plan(), cap_plan()]).difference(unary_union([K.fit_hole(*c) for c in peg_xy()]))
    return {"레버": (mv(lever_plan(), phi, OO), "레버"), "팔": (mv(arm_plan(), s["arm"], FF), "황동"),
            "세로": (mv(vrod_plan(), s["up"], s["Q"]), "쇠"), "측면": (mv(srod_plan(), s["sd"], s["E"]), "쇠"),
            "평행": (mv(pbar_plan(), s["pb"], s["P"]), "황동"), "머리": (mv(head_plan(), 0.0, s["C"]), "머리"), "틀": (guide, "틀")}


def draw_assembly():
    f = K.Fig(1420, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "레버를 흔들면 십자머리가 오른쪽 긴 벽(곧은 자)과 같은 틈을 지키며 곧게 오르내려요", "s", "start", px=True)
    f.at(510, 830, 4.0)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-113, 0, 93, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    s = state(PHI0)
    for k, (g, c) in front(PHI0).items():
        f.path(g, *COL[c], 1.0, 0.9 if k != "틀" else 0.95)
    f.path(mv(lever_plan(), PHI_HI, OO), "none", "#64748b", 0.8, 0.5)
    hc = hand_at(PHI0)
    f.path(circ(H_POST / 2, hc), "#64748b", "#1e293b", 1.0)
    f.skewer_end(*hc, name="")
    f.path(circ(BOSS_R, FF), "#facc15", "#854d0e", 1.0)
    for k in ("Q", "E", "P", "C"):
        f.skewer_end(*s[k], name="")
    f.skewer_end(*OO, name=H_O)
    f.skewer_end(*FF, name=H_F)
    f.skewer_end(*ST, name="")
    f.text(ST[0] - 8.5, ST[1] - 1.2, H_ST, "hn")
    for h in H_FR:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + {"K8": -10.0, "L8": 0.0, "M8": 8.0, "K9": -10.0}.get(h, 8.5), y - (7.5 if h == "L8" else 1.2), h, "hn")
    f.line(hc[0] - 9, hc[1] - 12, hc[0] - 9, hc[1] + 12, "arr", True, True)
    f.line(RW_X1 + 8, CY_LO, RW_X1 + 8, CY_HI, "arr", True, True)
    f.label(hc[0] + 2, hc[1] - 7, -108, -14, "손잡이", "start")
    f.label(-55.0, OO[1] - 3, -62, 22, "측면 레버(축)", "start")
    f.label((s["P"][0] + FF[0]) / 2, (s["P"][1] + FF[1]) / 2 + 3, -62, 178, "흔들 축 팔", "end")
    f.label(FF[0] + 4, FF[1] + 4, 108, 178, "흔들 축", "start")
    f.label(s["C"][0] - 25, s["C"][1] + (s["P"][1] - s["C"][1]) * 25 / PC, -62, 154, "평행 막대", "end")
    f.label(s["Q"][0] + 0.6 * (s["P"][0] - s["Q"][0]), s["Q"][1] + 0.6 * (s["P"][1] - s["Q"][1]), -62, 120, "세로 막대", "end")
    f.label(s["E"][0] - 1, s["E"][1] + 0.55 * (s["C"][1] - s["E"][1]) - 24, 108, 66, "측면 막대", "start")
    f.label(s["C"][0] + 7, s["C"][1] + 3, 108, 154, "십자머리", "start")
    f.label(EX + 3, s["C"][1] - 30, 108, 100, "피스톤 막대", "start")
    f.label(EX + 4, s["C"][1] + PS_TOP - 6, 108, 45, "피스톤", "start")
    f.label(RW_X1 - 3, 130.0, 108, 140, "곧은 자(긴 벽)", "start")
    f.label(LW_X0 + 3, 40.0, -55, 38, "실린더", "end")
    f.label(ST[0] - 2, ST[1], -62, 90, "멈춤 꼬치", "end")
    f.text(1105, 90, "앞뒤 차례(뒤판에서 앞으로)", "t", "start", px=True)
    for i, t in enumerate(["뒤판", "첫째 층: 측면 레버, 흔들 축 팔", "둘째 층: 세로 막대, 측면 막대", "셋째 층: 평행 막대", "넷째 층: 십자머리, 안내틀 앞", "맨 앞: 손잡이 기둥"]):
        f.text(1105, 116 + 22 * i, t, "s", "start", px=True)
    f.text(1105, 270, "꼬치", "t", "start", px=True)
    for i, (n, c) in enumerate(sorted(_by_len().items(), reverse=True)):
        f.text(1105, 294 + 20 * i, f"{n} mm {c}개", "s", "start", px=True)
    f.text(1105, 390, f"멈춤 고리: 2 mm {RINGS[2]}개", "s", "start", px=True)
    f.text(1105, 414, f"십자머리 오르내림 {STROKE:.0f} mm", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"lever": (340, 160, 3.0), "arm": (780, 140, 3.0), "pbar": (1070, 140, 3.0), "vrod": (90, 520, 3.0), "srod": (230, 520, 3.0), "head": (400, 520, 3.0), "guide": (870, 520, 3.0)}
    more = {"lever": [f"축에서 가운데 핀 {OQ:g}, 끝 핀 {OE:g}, 손잡이 {HAND_R:.0f}"], "arm": [f"두 핀 사이 {RF:g}, 통 높이 {Z_BOSS - Z10:.1f}"], "pbar": [f"두 핀 사이 {PC:g}"],
            "vrod": [f"핀 사이 {HL:g}"], "srod": [f"핀 사이 {HL:g}"], "head": [f"피스톤 폭 {2 * (XH_HW - 1.5):g}, 가운데 구멍에서 아래 끝까지 {-(PS_TOP - PS_H):g}"], "guide": [f"벽 사이 {WALL_R - WALL_L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 12, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 3.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 38 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 850, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.",
                     f"멈춤 고리: 2 mm {RINGS[2]}개. 더 살 것은 없어요. 뽑을 부품은 하나씩 일곱 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = {k: g for k, (g, _) in front(PHI0).items()}
    lv, am, vr, sr, pb, hd, gd = (q[k] for k in ("레버", "팔", "세로", "측면", "평행", "머리", "틀"))
    base = [H_O, H_F, H_ST]
    hx, hy = hand_at(PHI0)
    steps = [
        dict(cap=T[0], sk=base),
        dict(cap=T[1], new=[lv, vr, pb], sk_old=base),
        dict(cap=T[2], new=[lv], sk_old=base),
        dict(cap=T[3], new=[am], old=[lv], sk_old=base),
        dict(cap=T[4], new=[vr, sr], old=[lv, am], sk_old=base),
        dict(cap=T[5], new=[pb], old=[lv, am, vr, sr], sk_old=base),
        dict(cap=T[6], new=[hd], old=[lv, am, vr, sr, pb], sk_old=base),
        dict(cap=T[7], new=[gd], old=[lv, am, vr, sr, pb, hd], sk=H_FR, sk_old=base),
        dict(cap=T[8], old=[lv, am, vr, sr, pb, hd, gd], sk_old=[*base, *H_FR], arrows=[(hx - 9, hy - 14, hx - 9, hy + 14), (RW_X1 + 8, CY_LO, RW_X1 + 8, CY_HI)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=480,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(PHI0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[sk_(SK_O, H_O, S["레버 축 꼬치"]), rg(S["레버 축 뒤 고리"]), sk_(SK_F, H_F, S["흔들 축 꼬치"]), rg(S["흔들 축 뒤 고리"]), sk_(SK_ST, H_ST, S["멈춤 꼬치"])]),
        dict(text=T[1], add=[pr("lever", m["측면 레버"]), pr("vrod", m["세로 막대"]), pr("pbar", m["평행 막대"]),
                             sk_(SK_Q, "Q", m["Q 핀"]), sk_(SK_Q, "E", m["E 핀"]), sk_(SK_P, "P", m["P 핀"]), sk_(SK_C, "C", m["C 핀"]), sk_(SK_HA, "손잡이", m["손잡이 속심"])]),
        dict(text=T[2], add=[rg(S["레버 축 앞 고리"]), rg(m["Q 핀 사이 고리"]), rg(m["E 핀 사이 고리"])]),
        dict(text=T[3], add=[pr("arm", m["흔들 축 팔"]), rg(S["흔들 축 앞 고리"]), rg(m["P 핀 첫 사이 고리"])]),
        dict(text=T[4], add=[pr("srod", m["측면 막대"]), rg(m["Q 핀 앞 고리"]), rg(m["E 핀 앞 고리"])]),
        dict(text=T[5], add=[rg(m["P 핀 둘째 사이 고리"]), rg(m["C 핀 첫 사이 고리"]), rg(m["P 핀 앞 고리"])]),
        dict(text=T[6], add=[rg(m["C 핀 둘째 사이 고리"]), pr("head", m["십자머리"]), rg(m["C 핀 앞 고리"])]),
        dict(text=T[7], add=[pr("guide", S["안내틀"]), *[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR]]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
