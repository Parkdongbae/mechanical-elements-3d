# 332 선박용 측면 레버 평행 운동 — 출력만으로 만들기
# 아래의 측면 레버(축 A)를 흔들면, 레버 가운데 핀과 반지름 막대(고정점 F)가 C·D 막대 위의 한 점을 곧게 움직이고(와트 링크),
# 평행사변형(레버, 측면 막대, 평행 막대, C·D 막대)이 그 움직임을 2배로 키워 십자머리 E를 곧게 오르내린다.
# 원본(src/mm507/models/m332.ts, kit/k332.ts, docs/mm507-sheets/332.md)과 다르게 한 것은 GUIDE.simplify.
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

NO = 332
NAME = "선박용 측면 레버 평행 운동"
MODEL = "m332"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_A, H_F, H_ST = "F3", "T11", "M6"                     # 레버 축, 반지름 막대 고정점, 레버가 올라가다 멈추는 꼬치
H_FR = ["M7", "M8", "M9", "Q3", "Q4", "Q5", "S6", "S14", "S15", "Q15", "T14"]                 # 안내틀 꼬치
AA, FF, ST = K.hole(H_A), K.hole(H_F), K.hole(H_ST)
AP1 = 45.0                                             # 레버 축에서 가운데 핀까지
AP2 = 90.0                                             # 레버 축에서 끝 핀까지
BF = FF[0] - AA[0] - AP1                               # 반지름 막대 길이(95)
CL = FF[1] - AA[1]                                     # C·D 막대의 가운데 핀에서 C까지(80)
KK = AP2 / AP1                                         # 평행사변형이 키우는 배수(2)
LL = KK * CL * BF / (AP1 + BF)                         # 측면 막대 길이 = C·D 막대의 가운데 핀에서 D까지(108.6)
EX = AA[0] + AP2                                       # 십자머리가 지나는 곧은 선의 x(40)
PHI_M = 12.0                                           # 흔드는 각(양쪽)
HAND_X, HAND_Y = -40.0, 14.0                            # 손잡이 기둥(레버 좌표): 바닥에 손가락이 안 닿게 꼬리를 위로 올림
HAND_R = math.hypot(HAND_X, HAND_Y)                    # 레버 축에서

# 레버
W_TAIL = 9.0                                           # 꼬리, 가운데의 반폭
HUB_R = 8.0                                            # 축 둘레 통
END_R = AA[1] - AP2 * math.sin(PHI_M * DEG) - K.BASE_TOP - 0.02      # 끝 동그라미: 다 내려가면 바닥판에 닿아 멈춤
EAR_W = (ST[1] - AA[1]) * math.cos(PHI_M * DEG) - (ST[0] - AA[0]) * math.sin(PHI_M * DEG) - K.SKEWER_D / 2 - 0.02  # 귀: 다 올라가면 멈춤 꼬치에 닿음
EAR_X0, EAR_X1 = 64.0, 82.0
# 막대
W_RB, R_RB = 8.0, 6.0                                  # 반지름 막대, 평행 막대의 폭과 눈 반지름
R_E = 5.5                                              # 평행 막대 E 눈
W_CD, R_CD = 10.0, 6.0                                 # C·D 막대
W_SR, R_SR = 13.0, 7.0                                 # 측면 막대
# 관절 둥근 판(손가락 끼임 막기): 핀과 가운데가 같은 둥근 테는 돌아도 모양이 그대로라, 두 막대 사이 모서리에 손가락이 못 닿음
R_DE = 15.0                                            # 측면 막대의 E 둥근 판 반지름
PAD_CD, PAD_CD_D = 19.5, 10.0                          # C·D 막대 넓은 판: C 쪽 반폭, D 쪽 반폭(차츰 좁아짐)
PAD_RB, PAD_RBL = 9.0, 18.0                            # 반지름 막대의 C 끝 넓은 판의 반폭, 길이
E_CUT = 11.0                                           # E 둥근 판은 오른쪽을 여기서 잘라 냄(긴 벽 앞)
# 십자머리와 피스톤(E가 원점)
XH_HW, XH_HH = 11.0, 7.0                               # 십자머리 반폭, 반높이
ROD_W, ROD_T = 7.0, 3.0                                # 피스톤 막대 폭과 두께(얇게: 뒤로 눌려도 안 부러지게)
PS_TOP, PS_H = -60.0, 12.0                             # 피스톤 윗면, 높이
GAP = 1.5                                              # 십자머리, 피스톤과 곧은 벽 사이(닿지 않음)
WALL_L, WALL_R = EX - XH_HW - GAP, EX + XH_HW + GAP     # 27.5, 52.5

# 안내틀(앞에서 본 모양)
LW_X0 = 16.5                                           # 왼쪽 벽의 바깥
RW_X1 = 58.0                                           # 오른쪽 긴 벽(곧은 자)의 바깥
CAP_Y0, CAP_Y1 = 47.0, 52.0                            # 실린더 바닥
LW_Y1, RW_Y1 = 96.0, 166.0
P_L = (15.2, 74.0, WALL_L, 105.0)                    # 왼쪽 받침 다리(C·D 막대 오른쪽, 반지름 막대 아래)
P_R1 = (55.0, 33.0, 106.0, 76.0)                       # 오른쪽 아래 받침 다리(넓게: 안 뽑히게)
P_R2 = (55.0, 144.0, 96.0, 166.0)                      # 오른쪽 위 받침 다리

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.1, 7.1                                    # 첫째 층: 레버, 반지름 막대, 평행 막대
Z20, Z21 = 9.2, 13.7                                   # 둘째 층: C·D 막대, 측면 막대
Z30, Z31 = 16.0, 20.5                                  # 셋째 층: 십자머리와 피스톤
ZW1 = 25.2                                             # 안내틀 앞면
ZR = 7.7                                               # 오른쪽 긴 벽의 뒷면(반지름 막대와 레버 끝이 바로 뒤로 지나감)
ZCAP = 19.2                                            # 실린더 바닥의 뒷면(끝 핀이 뒤로 지나감)
Z_HUB = 14.0                                           # 레버 축 통의 앞
Z_HEND = 36.0                                          # 손잡이 기둥의 앞 끝
H_POST = 12.0                                          # 손잡이 기둥 지름
ZS = (7.15, 13.8)                                      # 사이 고리(첫째와 둘째 층 사이), 앞 고리
Z_P0 = 2.1                                             # 움직이는 핀 꼬치의 뒤 끝

SK_A, SK_F, SK_ST, SK_PIN, SK_E, SK_HA, SK_FR = 25, 20, 15, 15, 25, 25, 30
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


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(phi):
    """레버 각(도) → 핀 자리와 막대 각"""
    e = (math.cos(phi * DEG), math.sin(phi * DEG))
    P1 = (AA[0] + AP1 * e[0], AA[1] + AP1 * e[1])
    P2 = (AA[0] + AP2 * e[0], AA[1] + AP2 * e[1])
    dx, dy = FF[0] - P1[0], FF[1] - P1[1]
    d = math.hypot(dx, dy)
    a = (CL * CL - BF * BF + d * d) / (2 * d)
    h = math.sqrt(CL * CL - a * a)
    m = (P1[0] + a * dx / d, P1[1] + a * dy / d)
    C = min([(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)], key=lambda q: math.dist(q, (AA[0] + AP1, FF[1])))
    u = ((C[0] - P1[0]) / CL, (C[1] - P1[1]) / CL)
    D = (P1[0] + LL * u[0], P1[1] + LL * u[1])
    E = (P2[0] + LL * u[0], P2[1] + LL * u[1])
    return dict(phi=phi, P1=P1, P2=P2, C=C, D=D, E=E, up=math.atan2(u[1], u[0]) / DEG - 90.0,
                rb=math.atan2(C[1] - FF[1], C[0] - FF[0]) / DEG)


POSES = [float(a) for a in range(-12, 13, 2)]
EY_LO, EY_HI = state(-PHI_M)["E"][1], state(PHI_M)["E"][1]
STROKE = EY_HI - EY_LO


# ═════════════════ 평면 윤곽 ═════════════════
def lever_plan(holes=True):
    """레버(축 A가 원점): 손잡이 꼬리, 축 둘레, 위의 귀(멈춤), 끝의 큰 동그라미(바닥에 닿아 멈춤)"""
    body = Polygon([(HAND_X, -W_TAIL), (AP2, -W_TAIL), (AP2, W_TAIL), (HAND_X, W_TAIL)])
    arm = K.stadium((HAND_X, 0.0), (HAND_X, HAND_Y), 2 * W_TAIL)
    ear = Polygon([(EAR_X0 - 6, W_TAIL - 0.1), (EAR_X1 + 4, W_TAIL - 0.1), (EAR_X1, EAR_W), (EAR_X0, EAR_W)])
    g = unary_union([body, arm, circ(11.0), ear, circ(END_R, (AP2, 0.0), 128)])
    if not holes:
        return g
    return g.difference(unary_union([K.turn_hole(0, 0), K.fit_hole(AP1, 0), K.fit_hole(AP2, 0)]))


def rbar_outline():
    return unary_union([bar(BF, W_RB, R_RB), box(BF - PAD_RBL, -PAD_RB, BF, PAD_RB), circ(PAD_RB, (BF, 0.0))])


def cd_outline():
    return unary_union([bar(LL, W_CD, R_CD, True), circ(R_CD, (0.0, CL)), unary_union([circ(PAD_CD, (0.0, CL)), circ(PAD_CD_D, (0.0, LL))]).convex_hull])


def side_outline():
    return unary_union([bar(LL, W_SR, R_SR, True), circ(R_DE, (0.0, LL)).intersection(box(-R_DE - 1, 0.0, E_CUT, LL + R_DE + 1))])


def rbar_plan():
    """반지름 막대(F가 원점, +x가 C). F 둘레의 둥근 판이 긴 벽과의 사이에 손가락이 못 닿게 함"""
    return rbar_outline().difference(unary_union([K.turn_hole(0, 0), K.fit_hole(BF, 0)]))


def pbar_plan():
    """평행 막대(D가 원점, +x가 E)"""
    g = unary_union([K.stadium((0, 0), (AP2 - AP1, 0), W_RB), circ(R_RB), circ(R_E, (AP2 - AP1, 0.0))])
    return g.difference(unary_union([K.fit_hole(0, 0), K.fit_hole(AP2 - AP1, 0)]))


def cd_plan():
    """C·D 막대(레버 가운데 핀이 원점, +y가 위)"""
    return cd_outline().difference(unary_union([K.turn_hole(0, y) for y in (0.0, CL, LL)]))


def side_plan():
    """측면 막대(레버 끝 핀이 원점, +y가 위)"""
    return side_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, LL)]))


def head_plan():
    """십자머리 + 피스톤 막대 + 피스톤(E가 원점)"""
    head = box(-XH_HW + 2, -XH_HH + 2, XH_HW - 2, XH_HH - 2).buffer(2.0, 8)
    rod = box(-ROD_W / 2, PS_TOP - 0.5, ROD_W / 2, -XH_HH + 1)
    pis = box(-XH_HW + 1.5, PS_TOP - PS_H + 1.5, XH_HW - 1.5, PS_TOP - 1.5).buffer(1.5, 8)
    return unary_union([head, rod, pis]).difference(K.turn_hole(0, 0))


def wall_plan():
    """안내틀 앞판(실린더 바닥은 뒤를 얇게 해서 따로)"""
    return unary_union([box(LW_X0, CAP_Y0, WALL_L, LW_Y1), box(WALL_R, CAP_Y0, RW_X1, RW_Y1),
                        box(*P_L), box(*P_R1), box(*P_R2)])


def cap_plan():
    return box(WALL_L - 0.1, CAP_Y0, WALL_R + 0.1, CAP_Y1)


def legs_plan():
    return unary_union([box(*P_L), box(*P_R1), box(*P_R2)])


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
def rbar_local():
    return K.prism(rbar_plan(), Z10, Z11)


@lru_cache(None)
def pbar_local():
    return K.prism(pbar_plan(), Z10, Z11)


@lru_cache(None)
def cd_local():
    return K.prism(cd_plan(), Z20, Z21)


@lru_cache(None)
def side_local():
    return K.prism(side_plan(), Z20, Z21)


@lru_cache(None)
def head_local():
    thin = box(-ROD_W / 2 - 0.01, PS_TOP + 0.01, ROD_W / 2 + 0.01, -XH_HH - 0.01)     # 막대의 곧은 부분은 앞을 얇게
    return K.prism(head_plan(), Z30, Z31) - K.prism(thin, Z30 + ROD_T, Z31 + 1)


@lru_cache(None)
def guide_asm():
    m = K.prism(wall_plan(), Z30, ZW1) + K.prism(legs_plan(), 0.0, Z30 + 0.01) + K.prism(cap_plan(), ZCAP, ZW1)
    m += K.prism(box(WALL_R, CAP_Y0, RW_X1, RW_Y1), ZR, Z30 + 0.01)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in peg_xy()]), -1.0, ZW1 + 1.0)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


@lru_cache(None)
def statics():
    holes = [AA, FF, ST, *peg_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "안내틀": guide_asm(),
         "레버 축 꼬치": board_sk(AA, SK_A), "레버 축 뒤 고리": ring(AA, 0.0), "레버 축 앞 고리": ring(AA, Z_HUB + 0.1),
         "고정점 꼬치": board_sk(FF, SK_F), "고정점 뒤 고리": ring(FF, 0.0), "고정점 앞 고리": ring(FF, Z11 + 0.15),
         "멈춤 꼬치": board_sk(ST, SK_ST)}
    for h, c in zip(H_FR, peg_xy()):
        d[f"틀 꼬치 {h}"] = board_sk(c, SK_FR)
    return d


def place(m, ang, c):
    return m.rotate((0, 0, ang)).translate((c[0], c[1], 0))


def hand_at(phi):
    c, s_ = math.cos(phi * DEG), math.sin(phi * DEG)
    return (AA[0] + HAND_X * c - HAND_Y * s_, AA[1] + HAND_X * s_ + HAND_Y * c)


def movers(phi):
    s = state(phi)
    P1, P2, C, D, E = (s[k] for k in ("P1", "P2", "C", "D", "E"))
    lev = place(lever_local(), phi, AA)
    hc = hand_at(phi)
    pin = lambda c, n=SK_PIN: sk(c, Z_P0, Z_P0 + n)                            # noqa: E731
    return {"측면 레버": lev, "손잡이 속심": sk(hc, Z_HEND - SK_HA, Z_HEND),
            "반지름 막대": place(rbar_local(), s["rb"], FF), "평행 막대": place(pbar_local(), phi, D),
            "C·D 막대": place(cd_local(), s["up"], P1), "측면 막대": place(side_local(), s["up"], P2),
            "십자머리": place(head_local(), 0.0, E),
            "가운데 핀": pin(P1), "끝 핀": pin(P2), "C 핀": pin(C), "D 핀": pin(D), "E 핀": pin(E, SK_E),
            **{f"{n} 사이 고리": ring(c, ZS[0]) for n, c in (("가운데 핀", P1), ("끝 핀", P2), ("C 핀", C), ("D 핀", D), ("E 핀", E))},
            **{f"{n} 앞 고리": ring(c, ZS[1]) for n, c in (("가운데 핀", P1), ("끝 핀", P2), ("C 핀", C), ("D 핀", D))},
            "E 핀 둘째 사이 고리": ring(E, ZS[1]), "E 핀 앞 고리": ring(E, Z31 + 0.2)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="332-lever.stl", label="측면 레버(손잡이 기둥과 축 통이 한 몸)", count=1, make=lambda: flat_make(lever_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="332-rbar.stl", label="반지름 막대 F·C(C 끝이 넓음)", count=1, make=lambda: flat_make(rbar_local()), pose=FLAT),
    dict(file="332-pbar.stl", label="평행 막대 E·D(가장 짧은 막대)", count=1, make=lambda: flat_make(pbar_local()), pose=FLAT),
    dict(file="332-cd.stl", label="C·D 막대(C 쪽이 넓은 판, 구멍 셋)", count=1, make=lambda: flat_make(cd_local()), pose=FLAT),
    dict(file="332-side.stl", label="측면 막대(위 끝이 둥근 판)", count=1, make=lambda: flat_make(side_local()), pose=FLAT),
    dict(file="332-head.stl", label="십자머리(피스톤 막대와 피스톤이 한 몸)", count=1, make=lambda: flat_make(head_local()), pose=FLAT),
    dict(file="332-guide.stl", label="안내틀(실린더와 곧은 자, 받침 다리가 한 몸)", count=1, make=lambda: flat_make(guide_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 받침 다리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_A, count=1, use="레버 축 꼬치", at=[H_A]),
    dict(len=SK_F, count=1, use="반지름 막대 고정 꼬치", at=[H_F]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치", at=[H_ST]),
    dict(len=SK_PIN, count=4, use="움직이는 핀 꼬치", at=["레버 가운데", "레버 끝", "C", "D"]),
    dict(len=SK_E, count=1, use="십자머리 핀 꼬치", at=["E"]),
    dict(len=SK_HA, count=1, use="손잡이 속심 꼬치", at=["손잡이 기둥"]),
    dict(len=SK_FR, count=len(H_FR), use="안내틀 꼬치", at=list(H_FR)),
]
RINGS = {2: 15, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="측면 레버를 흔들면 레버 가운데에서 올라간 C·D 막대를 반지름 막대가 반대쪽에서 붙잡아, C·D 막대 위의 한 점이 곧게 움직여요. "
              "레버, 측면 막대, 평행 막대, C·D 막대가 늘 평행사변형이라 그 곧은 움직임이 2배로 커져 십자머리 E에 전해져요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 뒤판 {H_A} 구멍에 25 mm 꼬치 1개, {H_F} 구멍에 20 mm 꼬치 1개를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 1개씩 끼워 뒤판에 닿게 밀어요. {H_ST} 구멍에는 15 mm 꼬치 1개를 꽂아요.",
        f"책상에서 핀을 심어요. 15 mm 꼬치 1개씩을 레버의 가운데 구멍과 끝 구멍에, 반지름 막대의 끝 구멍에, 평행 막대의 한쪽 구멍(눈이 아주 조금 큰 쪽, D)에 뒷면과 나란하게 꽂고, 평행 막대의 다른 쪽 구멍(E)에는 25 mm 꼬치 1개를 꽂아요. {SK_HA} mm 꼬치 1개는 레버 손잡이 기둥에 끝까지 꽂아요.",
        f"레버를 {H_A} 꼬치에, 반지름 막대를 {H_F} 꼬치에 끼우고 앞에 2 mm 멈춤 고리를 1개씩 끼워요. 레버 가운데, 레버 끝, C의 핀에 2 mm 멈춤 고리를 1개씩 끼워요.",
        "평행 막대의 두 핀에도 2 mm 멈춤 고리를 1개씩 끼워요. C·D 막대의 위 구멍을 D 핀에 끼운 다음, 그대로 들어 아래 구멍은 레버 가운데 핀에, 가운데 구멍은 C 핀에 끼워요.",
        "측면 막대의 아래 구멍을 레버 끝 핀에, 위 구멍을 E 핀에 끼워요. 가운데 핀, 끝 핀, C 핀, D 핀 앞에 2 mm 멈춤 고리를 1개씩 끼워 빠지지 않게 해요.",
        "E 핀에 2 mm 멈춤 고리 1개, 십자머리, 2 mm 멈춤 고리 1개를 차례로 끼워요. 피스톤이 아래로 늘어져요.",
        f"안내틀의 실린더 속에 피스톤이 오게 대고 30 mm 꼬치 {len(H_FR)}개를 {', '.join(H_FR)} 구멍에 앞에서 꽂아요. 앞면과 거의 나란하면 돼요.",
        "왼쪽 손잡이 기둥을 잡고 천천히 올렸다 내렸다 해요. 십자머리가 오른쪽 긴 벽(곧은 자)과 같은 틈을 지키며 곧게 오르내려요.",
    ],
    ask=["레버 끝 핀은 둥근 길을 그리는데 십자머리는 왜 곧은 길을 갈까요? 오른쪽 긴 벽과의 틈을 눈으로 따라가 봐요.",
         "반지름 막대를 빼면 C·D 막대와 십자머리는 어떻게 될까요? 왜 반지름 막대가 반대쪽에서 와야 할까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 배에서는 피스톤이 십자머리를 밀어 레버를 흔들지만, 여기서는 레버의 왼쪽 손잡이를 손으로 흔들어요.",
        f"구멍 격자에 맞춰 레버 축은 {H_A}, 반지름 막대 고정점은 {H_F}로 옮겼어요. 레버 가운데 핀은 {AP1:g} mm, 끝 핀은 {AP2:g} mm, 반지름 막대는 {BF:g} mm, C까지는 {CL:g} mm, 측면 막대는 {LL:.1f} mm예요.",
        f"흔드는 각은 모델의 9도에서 {PHI_M:g}도로 키워 십자머리가 {STROKE:.0f} mm 오르내려요. 아래는 레버 끝이 바닥판에, 위는 레버의 귀가 {H_ST} 멈춤 꼬치에 닿아 멈춰요.",
        "판화 밖에 있는 레버 왼쪽의 크랭크 막대는 빼고 그 자리에 손잡이를 달았어요. 손가락이 바닥에 안 닿게 레버 꼬리를 위로 구부렸어요.",
        "모델의 피스톤 막대는 누르개가 잡지만 여기서는 십자머리와 함께 E 핀에 매달려 늘어져요. 그래서 피스톤의 좌우 자리는 E가 정해요.",
        "F를 받치던 긴 기둥은 빼고 뒤판 꼬치를 고정점으로 써요.",
        "실린더는 둥근 통 대신 앞이 트인 두 벽과 바닥이에요. 누르개는 뺐어요. 벽은 피스톤에 닿지 않아요(한쪽 틈 1.5 mm). 곧게 움직이게 하는 것은 벽이 아니라 막대들이에요.",
        "오른쪽 긴 벽(곧은 자)은 모델에 없어요. 십자머리가 곧게 가는지 눈으로 견주려고 더했어요.",
        "앞뒤 차례를 바꿨어요. 십자머리와 피스톤 막대를 측면 막대 앞에 두어 곧게 움직이는 것이 잘 보이게 했어요.",
        "C·D 막대의 넓은 판, 반지름 막대의 넓은 C 끝, 측면 막대 위 끝의 둥근 판은 모델에 없어요. 막대 사이 모서리에 손가락이 끼지 않게 더했어요. 핀 사이 길이는 그대로라 움직임은 같아요.",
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
    for nm, m, pl in (("lever", lever_local(), lever_plan()), ("rbar", rbar_local(), rbar_plan()), ("pbar", pbar_local(), pbar_plan()),
                      ("cd", cd_local(), cd_plan()), ("side", side_local(), side_plan()), ("head", head_local(), head_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


def _angles(phi):
    s = state(phi)
    return {"lever": phi, "rbar": s["rb"], "pbar": phi, "cd": s["up"], "side": s["up"], "head": 0.0, "fix": 0.0}


def statics_solve(phi, extra, sign):
    """평면 평형: 다섯 몸(레버, C·D, 측면, 반지름, 평행 막대)의 핀 힘 14개와 레버에 거는 돌림힘 하나. extra: 십자머리에 아래(sign=+1) 또는 위(-1)로 더 거는 짐 N.
    돌려줌 (레버에 거는 돌림힘 N mm, {핀: 힘 크기 N})"""
    s, W, ang = state(phi), weights(), _angles(phi)
    at = {"lever": AA, "rbar": FF, "pbar": s["D"], "cd": s["P1"], "side": s["P2"], "head": s["E"]}
    com = lambda b: np.array(at[b]) + (lambda c, a: np.array([c[0] * math.cos(a) - c[1] * math.sin(a), c[0] * math.sin(a) + c[1] * math.cos(a)]))(W[b][1], ang[b] * DEG)  # noqa: E731
    bodies = ["lever", "cd", "side", "rbar", "pbar"]
    joints = [("A", "lever", None, AA), ("P1", "lever", "cd", s["P1"]), ("P2", "lever", "side", s["P2"]), ("C", "rbar", "cd", s["C"]),
              ("F", "rbar", None, FF), ("D", "pbar", "cd", s["D"]), ("E", "pbar", "side", s["E"])]
    M, rhs = np.zeros((15, 15)), np.zeros(15)
    for j, (_, a, b, p) in enumerate(joints):
        for body, sg in ((a, 1.0), (b, -1.0)):
            if body is None:
                continue
            i = 3 * bodies.index(body)
            M[i, 2 * j] += sg
            M[i + 1, 2 * j + 1] += sg
            M[i + 2, 2 * j] += -sg * p[1]
            M[i + 2, 2 * j + 1] += sg * p[0]
    M[3 * bodies.index("lever") + 2, 14] = 1.0
    loads = [(b, W[b][0], com(b)) for b in bodies]
    loads.append(("pbar", W["head"][0] + sign * extra, np.array(s["E"])))
    for b, w, c in loads:
        i = 3 * bodies.index(b)
        rhs[i + 1] += w
        rhs[i + 2] += w * c[0]
    q = np.linalg.solve(M, rhs)
    f = {n: float(np.hypot(q[2 * j], q[2 * j + 1])) for j, (n, *_) in enumerate(joints)}
    f["H"] = W["head"][0] + extra
    return float(q[14]), f


PINS = [("P1", "lever", "cd"), ("P2", "lever", "side"), ("C", "rbar", "cd"), ("F", "rbar", "fix"), ("D", "pbar", "cd"), ("E", "pbar", "side"), ("H", "pbar", "head")]


def torque_need(mu, extra=1.0):
    """레버를 천천히 돌리는 데 드는 돌림힘 N mm(축 A의 마찰은 빼고: 따로 셈): 무게 + 십자머리의 1 N 짐 + 움직이는 핀 마찰. (가장 큰 돌림힘, 그때 축에 걸리는 힘)"""
    worst, at_a = 0.0, 0.0
    for phi in np.arange(-PHI_M, PHI_M + 0.01, 1.0):
        a0, a1 = _angles(phi - 0.05), _angles(phi + 0.05)
        rate = {k: ((a1[k] - a0[k] + 180) % 360 - 180) / 0.1 for k in a0}
        for way in (1.0, -1.0):                                               # 올릴 때(짐은 아래로), 내릴 때(짐은 위로)
            T, f = statics_solve(float(phi), extra, way)
            drive = way * T
            fric = sum(mu * f[n] * K.TURN_D / 2 * abs(rate[a] - rate[b]) for n, a, b in PINS)
            need = max(drive, 0.0) + fric
            if need > worst:
                worst, at_a = need, f["A"]
    return worst, at_a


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
    mid1, mid2, mid3 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2
    stop_r = ST[0] - AA[0]
    push = 10.0
    out = [("레버 축 꼬치(손잡이를 10 뉴턴으로 밀어 멈춤에 닿았을 때)", (push * (Z_HEND - 7.5) + push * HAND_R / stop_r * mid1) / sk_w, X.LIM_SK),
           ("레버 축 꼬치(레버를 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("레버 축 꼬치(끝을 50 뉴턴으로 들어 올려 멈춤에 닿았을 때)", X.skewer(H * (AP2 / stop_r - 1), mid1, d, "외팔"), X.LIM_SK),
           ("멈춤 꼬치(끝을 50 뉴턴으로 들어 올릴 때)", X.skewer(H * AP2 / stop_r, mid1, d, "외팔"), X.LIM_SK),
           ("고정점 꼬치(반지름 막대를 50 뉴턴으로 당길 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("첫째와 둘째 층을 잇는 핀(50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("십자머리 핀(십자머리를 50 뉴턴으로 누를 때)", X.skewer(H, mid3 - mid2, d, "외팔"), X.LIM_SK),
           ("손잡이 기둥 밑동(10 뉴턴, 속심은 안 셈)", push * (Z_HEND - 7.5 - Z11) / tube(H_POST, K.FIT_D), X.LIM_X)]
    for nm, L_, w in (("반지름 막대", BF, W_RB), ("C·D 막대", LL, W_CD), ("측면 막대", LL, W_SR)):
        t = Z11 - Z10 if nm == "반지름 막대" else Z21 - Z20
        out.append((f"{nm} 앞뒤 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * L_ / 4 / (w * t ** 2 / 6), X.LIM_P))
    for nm, w, t in (("반지름 막대", W_RB, Z11 - Z10), ("평행 막대", W_RB, Z11 - Z10), ("C·D 막대", W_CD, Z21 - Z20), ("측면 막대", W_SR, Z21 - Z20)):
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((w - K.TURN_D) * t), X.LIM_P))
    # 피스톤을 앞에서 뒤로 누르면 바로 뒤의 측면 막대에 닿아 멈춤: 그만큼만 휨
    arm, dz = -(PS_TOP - PS_H / 2) - XH_HH, Z30 - Z21
    out.append((f"피스톤 막대 앞뒤 굽힘(피스톤을 뒤로 눌러 측면 막대에 닿을 때까지 {dz:.1f} mm 휨)", 1.5 * X.E_HI * ROD_T * dz / arm ** 2, X.LIM_P))
    out.append(("피스톤 막대 옆 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * arm / 4 / (ROD_T * ROD_W ** 2 / 6), X.LIM_P))
    out.append(("피스톤 막대 당김(50 뉴턴)", H / (ROD_W * ROD_T), X.LIM_P))
    zb = (RW_X1 - WALL_R) * (ZW1 - Z30) ** 2 / 6
    out.append(("오른쪽 긴 벽(받침 다리 사이 가운데를 50 뉴턴으로 누를 때)", H * (P_R2[1] - P_R1[3]) / 4 / zb, X.LIM_P))
    lw, lc = P_L[1] - (CAP_Y0 + CAP_Y1) / 2, P_R1[0] - (LW_X0 + WALL_L) / 2
    kw = (WALL_L - LW_X0) * (ZW1 - Z30) ** 3 / 12 / lw ** 3
    kc = (CAP_Y1 - CAP_Y0) * (ZW1 - ZCAP) ** 3 / 12 / lc ** 3
    out.append(("실린더 왼쪽 벽 아래(50 뉴턴으로 뒤로 누를 때, 바닥이 오른쪽 벽과 나누어 받음)", H * kw / (kw + kc) * lw / ((WALL_L - LW_X0) * (ZW1 - Z30) ** 2 / 6), X.LIM_P))
    out.append(("실린더 바닥(같은 힘의 나눠 받는 몫)", H * kc / (kw + kc) * (P_R1[0] - WALL_L) / ((CAP_Y1 - CAP_Y0) * (ZW1 - ZCAP) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, ZW1) for x, y in ((LW_X0, CAP_Y0), (LW_X0, LW_Y1), (RW_X1, CAP_Y0), (RW_X1, RW_Y1), (WALL_R, (P_R1[3] + P_R2[1]) / 2))]
    return X.anchor_pull(legs_plan(), peg_xy(), {"안내틀 앞면": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    r_ = circ(K.RING_OD / 2)
    at = lambda y: affinity.translate(r_, 0.0, y)                              # noqa: E731
    return {"측면 레버": ("W", fat(lever_plan(False)), Z11),
            "레버 축 통": ("W", fat(circ(HUB_R)), Z_HUB),
            "손잡이 기둥": ("W", fat(circ(H_POST / 2, (HAND_X, HAND_Y))), Z_HEND),
            "반지름 막대": ("R", fat(rbar_outline()), Z11),
            "평행 막대": ("B", fat(unary_union([K.stadium((0, 0), (AP2 - AP1, 0), W_RB), circ(R_RB), circ(R_E, (AP2 - AP1, 0.0))])), Z11),
            "C·D 막대": ("Q", fat(cd_outline()), Z21),
            "C·D 막대의 고리": ("Q", fat(unary_union([at(0.0), at(CL), at(LL)])), ZS[1] + 2.0),
            "측면 막대": ("S", fat(side_outline()), Z21),
            "끝 핀 고리": ("S", fat(at(0.0)), ZS[1] + 2.0),
            "십자머리": ("H", fat(head_plan()), Z31),
            "E 핀 고리": ("H", fat(r_), Z31 + 2.2),
            "실린더 왼쪽 벽": ("fix", fat(box(LW_X0, CAP_Y0, WALL_L, LW_Y1)), ZW1),
            "실린더 바닥": ("fix", fat(cap_plan()), ZW1),
            "오른쪽 긴 벽": ("fix", fat(box(WALL_R, CAP_Y0, RW_X1, RW_Y1)), ZW1),
            "왼쪽 받침 다리": ("fix", fat(box(*P_L)), ZW1),
            "오른쪽 아래 다리": ("fix", fat(box(*P_R1)), ZW1),
            "오른쪽 위 다리": ("fix", fat(box(*P_R2)), ZW1),
            "멈춤 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, ST)), -K.BOARD_T + SK_ST),
            "고정점 고리": ("fix", fat(circ(K.RING_OD / 2, FF)), Z11 + 2.15),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


PIN_R = 11.0                                          # 핀으로 이어진 짝에서 빼는 핀 가운데 둘레 반지름(n336 과 같음)


def joints():
    """핀으로 이어진 짝 [(가, 나, 핀 이름, 가의 제 좌표에서 핀 자리, 나의 제 좌표에서 핀 자리)]"""
    p1, p2, c0 = (AP1, 0.0), (AP2, 0.0), (0.0, 0.0)
    out = [("측면 레버", n, "가운데", p1, c0) for n in ("C·D 막대", "C·D 막대의 고리")]
    out += [("측면 레버", n, "끝", p2, c0) for n in ("측면 막대", "끝 핀 고리")]
    out += [("반지름 막대", n, "C", (BF, 0.0), (0.0, CL)) for n in ("C·D 막대", "C·D 막대의 고리")]
    out += [("평행 막대", n, "D", c0, (0.0, LL)) for n in ("C·D 막대", "C·D 막대의 고리")]
    out += [("평행 막대", "측면 막대", "E", (AP2 - AP1, 0.0), (0.0, LL))]
    out += [(a, b, "E", c0, (AP2 - AP1, 0.0)) for a in ("십자머리", "E 핀 고리") for b in ("평행 막대",)]
    out += [(a, "측면 막대", "E", c0, (0.0, LL)) for a in ("십자머리", "E 핀 고리")]
    return out


def cut_bodies(k, e):
    """k 번째 핀 짝: 두 몸에서 핀 가운데 둘레 반지름 PIN_R 만 잘라 낸 것"""
    a, b, _, pa, pb = joints()[k]
    B = pinch_bodies(e)
    return {n: (B[n][0], B[n][1].difference(circ(PIN_R, p, 96)), B[n][2]) for n, p in ((a, pa), (b, pb))}


def joint_list():
    """잘라 내고도 남는 살이 있는 핀 짝의 번호(고리가 통째로 핀 둘레 안이면 남는 것이 없음)"""
    return [k for k in range(len(joints())) if all(g.area > 1.0 for _, g, _ in cut_bodies(k, 0.0).values())]


def pinch_skip():
    out = {frozenset((a, b)): "핀 둘레만 빼고 따로 셈" for a, b, *_ in joints()}
    out[frozenset(("반지름 막대", "고정점 고리"))] = "제 축의 멈춤 고리"
    return out


def _fn(t, e):
    s = state(t)
    return {"W": (t, AA), "R": (s["rb"], FF), "B": (t, s["D"]), "Q": (s["up"], s["P1"]), "S": (s["up"], s["P2"]), "H": (0.0, s["E"])}


def finger_solids(path, tt, e):
    return [*statics().values(), *movers(tt).values()]


def _pinch(bodies, skip, groups):
    path = X.Path("손잡이를 끝에서 끝까지 흔듦", _fn, -PHI_M, PHI_M, "swing", hand=[("W", (HAND_X, HAND_Y))], same="막대 길이(핀 사이)로 정해지고 뽑기 오차에 안 바뀜")
    why = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"
    return X.Pinch(bodies, [path], skip=skip, no_play={g: why for g in groups}, rules=True, confirm=X.no_finger(finger_solids))


@lru_cache(None)
def nip():
    return _pinch(pinch_bodies, pinch_skip(), "WRBQSH")


@lru_cache(None)
def joint_nip(k):
    groups = [g for g, _, _ in cut_bodies(k, 0.0).values()]
    return _pinch(lambda e: cut_bodies(k, e), {}, [g for g in groups if g != "fix"])


def joint_values(J):
    """핀 짝마다 (이름, 지름 16 의 가장 센 힘, 가는 손가락의 가장 센 힘, 통과, 글, 규칙으로 뺀 자리)"""
    out = []
    for k in joint_list():
        r = joint_nip(k).merge([J[f"joint_nip({k}).run(0, 1)"]])
        a, b, pin = joints()[k][:3]
        out.append((f"{a}~{b}({pin} 핀)", r["F16"], r["F10"], r["ok"], r["text"]))
    return out


# ═════════════════ 검사 ═════════════════
def seen():
    def along(kind, x_off, ys):
        def f(phi):
            s = state(phi)
            c, a = {"cd": (s["P1"], s["up"]), "side": (s["P2"], s["up"]), "rb": (FF, s["rb"]), "pb": (s["D"], phi)}[kind]
            z = {"cd": Z21, "side": Z21, "rb": Z11, "pb": Z11}[kind] + 0.05
            out = []
            for x in x_off:
                for y in ys:
                    q = mv(Point(x, y), a, c)
                    out.append(np.array([q.x, q.y, z]))
            return out
        return f

    def head(phi):
        E = state(phi)["E"]
        return [np.array([E[0] + x, E[1] + y, Z31 + 0.05]) for x in (-8.0, 0.0, 8.0) for y in (-5.0, 5.0)]

    def pis(phi):
        E = state(phi)["E"]
        return [np.array([E[0] + x, E[1] + y, Z31 + 0.05]) for x in (-8.0, -4.0, 4.0, 8.0) for y in np.arange(PS_TOP - PS_H + 2, PS_TOP - 1, 4.0)]

    def solids(phi):
        return [m for k, m in {**statics(), **movers(phi)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.05, 1.72, 6.3), (0.05, 1.72, 0.0), (0.0, 86.0, 12.0), 50.0)
    items = {"C·D 막대": along("cd", (-3.6, 3.6), np.arange(10.0, LL - 8, 8.0)), "측면 막대": along("side", (-5.0, 5.0), np.arange(12.0, LL - 8, 8.0)),
             "반지름 막대": along("rb", np.arange(10.0, BF - 6, 6.0), (-2.8, 2.8)), "평행 막대": along("pb", np.arange(8.0, AP2 - AP1 - 6, 5.0), (-2.8, 2.8)),
             "십자머리": head, "피스톤": pis}
    return X.seen(items, solids, [float(a) for a in range(-12, 13, 6)], eye)


def play_dev():
    """핀 구멍 놀음(반지름 (도는 구멍 - 꼬치) / 2)만큼 막대 길이가 늘거나 줄 때 십자머리가 곧은 선에서 벗어나는 가장 큰 값 mm"""
    p, worst = (K.TURN_D - K.SKEWER_D) / 2, 0.0
    for phi in POSES:
        s = state(phi)
        P1, P2 = s["P1"], s["P2"]
        for db in (-p, p):
            for dc in (-p, p):
                for dL in (-p, p):
                    dx, dy = FF[0] - P1[0], FF[1] - P1[1]
                    d = math.hypot(dx, dy)
                    cl, bf = CL + dc, BF + db
                    a = (cl * cl - bf * bf + d * d) / (2 * d)
                    h = math.sqrt(cl * cl - a * a)
                    m = (P1[0] + a * dx / d, P1[1] + a * dy / d)
                    C = min([(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)], key=lambda q: math.dist(q, s["C"]))
                    ex = P2[0] + (LL + dL) * (C[0] - P1[0]) / cl
                    worst = max(worst, abs(ex - EX))
    return worst


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_A, H_F, H_ST, *H_FR]
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 안내틀이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and legs_plan().bounds[1] >= K.BASE_TOP
             and all(legs_plan().contains(K.fit_hole(*c).buffer(K.MIN_WALL)) for c in peg_xy()),
             f"레버 축 {H_A}, 고정점 {H_F}, 멈춤 {H_ST}, 안내틀 {', '.join(H_FR)}. 안내틀 아래 끝 {legs_plan().bounds[1]:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g}, 십자머리 위 끝 {EY_HI + XH_HH:.1f}")
    fine = [state(float(a)) for a in np.linspace(-PHI_M, PHI_M, 241)]
    dev = max(abs(s["E"][0] - EX) for s in fine)
    arc = max(s["P2"][0] for s in fine) - min(s["P2"][0] for s in fine)
    rows.add("요점: 레버 끝 핀은 둥근 길인데 십자머리 핀은 곧은 길", dev < 0.02 and arc > 1.5,
             f"십자머리 핀이 곧은 선에서 벗어남 {dev:.3f} mm, 레버 끝 핀은 좌우로 {arc:.2f} mm 둥글게 감. 오르내림 {STROKE:.1f} mm(흔드는 각 {PHI_M:g}도)")
    lens = max(max(abs(math.dist(s["P1"], s["C"]) - CL), abs(math.dist(FF, s["C"]) - BF), abs(math.dist(s["P2"], s["E"]) - LL), abs(math.dist(s["D"], s["E"]) - (AP2 - AP1))) for s in fine)
    rows.add("요점: 평행사변형(C·D 막대와 측면 막대, 평행 막대와 레버가 늘 평행)이고 배수가 2", lens < 1e-6 and abs(KK - 2) < 1e-9,
             f"막대 길이 어긋남 {lens:.6f} mm, 평행 막대 {AP2 - AP1:g} = 레버 두 핀 사이, 배수 {KK:g}. 와트 링크: 레버 {AP1:g}, 반지름 막대 {BF:g}, 이음 {CL:g}")
    pd = play_dev()
    rows.add("핀 놀음을 넣어도 십자머리가 벽에 안 닿음", pd + 0.3 < GAP, f"놀음 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm 씩이면 옆으로 최대 {pd:.2f} mm, 벽 틈 {GAP:g}(뽑기 오차 몫 0.3 을 남김)")
    pb = [EY_LO + PS_TOP - PS_H, EY_HI + PS_TOP]
    rows.add("피스톤은 실린더 바닥에 안 닿고 위아래로 오감", pb[0] - CAP_Y1 >= 1.0 and WALL_R - WALL_L == 2 * (XH_HW + GAP),
             f"피스톤 아래 끝 가장 낮을 때 {pb[0]:.1f}(바닥 {CAP_Y1:g}), 위 끝 가장 높을 때 {pb[1]:.1f}")
    # 멈춤: 모양이 막음
    lo, hi = place(lever_local(), -PHI_M - 0.6, AA), place(lever_local(), PHI_M + 0.6, AA)
    S0 = statics()
    stop_lo, stop_hi = X.hit(lo, S0["바닥판"]), X.hit(hi, S0["멈춤 꼬치"])
    rows.add("흔드는 각의 두 끝에서 멈춤: 아래는 바닥판, 위는 멈춤 꼬치", stop_lo > 0.1 and stop_hi > 0.1,
             f"각 {PHI_M:g}도를 0.6도 넘기면 바닥판과 {stop_lo:.1f}, 멈춤 꼬치와 {stop_hi:.1f} 세제곱 mm 겹침(막힘). 끝 동그라미 반지름 {END_R:.2f}, 귀 높이 {EAR_W:.2f}")
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", HAND_R >= 18 and Z_HEND >= max(Z_P0 + SK_E, ZW1) + 8, f"반지름 {HAND_R:.0f} mm, 앞 끝 {Z_HEND:g}, 다른 것의 가장 앞 {max(Z_P0 + SK_E, ZW1):g}")
    worst = (99.0, "")
    for a in POSES:
        others = {k: v for k, v in {**S0, **movers(a)}.items() if k not in ("측면 레버", "손잡이 속심")}
        others["레버 몸"] = K.prism(lever_plan(), Z10, Z11).rotate((0, 0, a)).translate((AA[0], AA[1], 0))
        c = hand_at(a)
        g = X.finger_gap(c, H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐", worst[0] >= X.FING_NEED, f"가장 가까운 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    hv = hands()
    rows.add(*X.lock_row({"측면 레버": X.turn_lock(J_A, hv)}))
    rows.add(*X.hand_row({"손잡이 흔들기(1 뉴턴 짐은 십자머리에)": hand_table()}))
    jj = [f"joint_nip({k}).run(0, 1)" for k in joint_list()]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *jj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 레버와 바닥, 막대와 막대, 피스톤과 실린더 바닥")
    jv = joint_values(J)
    rows.add(f"핀으로 이어진 짝의 손가락 끼임(핀 가운데 둘레 {PIN_R:g} mm 만 빼고, 공통 셈): 누르는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", all(v[3] for v in jv),
             "; ".join(f"{n} 지름 16 {a:.1f}, 가는 손가락 {b:.1f} 뉴턴" + ("" if ok else " 넘음(" + t[:300] + ")") for n, a, b, ok, t in jv))
    rows.stress(stress_rows(), note="손잡이를 흔드는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(2도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, a0, z = statics(), movers(0.0), (0, 0, 1)
    todo = [*((k, S[k], z, 30) for k in ("레버 축 꼬치", "레버 축 뒤 고리", "고정점 꼬치", "고정점 뒤 고리", "멈춤 꼬치")),
            ("레버와 핀", a0["측면 레버"] + a0["가운데 핀"] + a0["끝 핀"] + a0["손잡이 속심"], z, 40), ("레버 축 앞 고리", S["레버 축 앞 고리"], z, 30),
            ("반지름 막대와 핀", a0["반지름 막대"] + a0["C 핀"], z, 30), ("고정점 앞 고리", S["고정점 앞 고리"], z, 30),
            *((f"{n_} 사이 고리", a0[f"{n_} 사이 고리"], z, 25) for n_ in ("가운데 핀", "끝 핀", "C 핀")),
            ("평행 막대와 C·D 막대", a0["평행 막대"] + a0["D 핀"] + a0["E 핀"] + a0["D 핀 사이 고리"] + a0["E 핀 사이 고리"] + a0["C·D 막대"], z, 30),
            ("측면 막대", a0["측면 막대"], z, 30),
            *((f"{n_} 앞 고리", a0[f"{n_} 앞 고리"], z, 25) for n_ in ("가운데 핀", "끝 핀", "C 핀", "D 핀")),
            ("E 핀 둘째 사이 고리", a0["E 핀 둘째 사이 고리"], z, 25), ("십자머리", a0["십자머리"], z, 25), ("E 핀 앞 고리", a0["E 핀 앞 고리"], z, 20),
            ("안내틀", S["안내틀"], z, 40), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 35) for h in H_FR)]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"레버가 앞으로": X.first_stop(a0["측면 레버"], [S["레버 축 앞 고리"]]), "레버가 뒤로": X.first_stop(a0["측면 레버"], [S["레버 축 뒤 고리"]], (0, 0, -1)),
            "반지름 막대가 앞으로": X.first_stop(a0["반지름 막대"], [S["고정점 앞 고리"]]), "C·D 막대가 앞으로": X.first_stop(a0["C·D 막대"], [a0["가운데 핀 앞 고리"], a0["C 핀 앞 고리"], a0["D 핀 앞 고리"]]),
            "측면 막대가 앞으로": X.first_stop(a0["측면 막대"], [a0["끝 핀 앞 고리"], a0["E 핀 둘째 사이 고리"]]), "십자머리가 앞으로": X.first_stop(a0["십자머리"], [a0["E 핀 앞 고리"]]),
            "평행 막대가 뒤로": X.first_stop(a0["평행 막대"], [S["뒤판"]], (0, 0, -1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 2.2 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"레버 축": SK_A - K.BOARD_T, "고정점": SK_F - K.BOARD_T, "멈춤": SK_ST - K.BOARD_T, "안내틀": SK_FR - K.BOARD_T, "움직이는 핀": Z_P0 + SK_E}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 40 mm 이내, 꼬치 끝이 다음 층에 안 걸림", all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(proud.values()) <= 40 and Z_P0 + SK_PIN <= ZCAP - 2 and SK_ST - K.BOARD_T < Z20,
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
    return {"레버": (mv(lever_plan(), phi, AA), "레버"), "반지름": (mv(rbar_plan(), s["rb"], FF), "황동"), "평행": (mv(pbar_plan(), phi, s["D"]), "황동"),
            "CD": (mv(cd_plan(), s["up"], s["P1"]), "쇠"), "측면": (mv(side_plan(), s["up"], s["P2"]), "쇠"),
            "머리": (mv(head_plan(), 0.0, s["E"]), "머리"), "틀": (guide, "틀")}


def draw_assembly():
    f = K.Fig(1420, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "레버를 흔들면 십자머리 E가 오른쪽 긴 벽(곧은 자)과 같은 틈을 지키며 곧게 오르내려요", "s", "start", px=True)
    s_ = 4.0
    f.at(510, 830, s_)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-113, 0, 93, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    phi = 0.0
    s = state(phi)
    for k, (g, c) in front(phi).items():
        f.path(g, *COL[c], 1.0, 0.9 if k != "틀" else 0.95)
    f.path(mv(lever_plan(), PHI_M, AA), "none", "#64748b", 0.8, 0.5)
    hc = hand_at(0.0)
    f.path(circ(H_POST / 2, hc), "#64748b", "#1e293b", 1.0)
    f.skewer_end(*hc, name="")
    for p in (s["P1"], s["P2"], s["C"], s["D"], s["E"]):
        f.skewer_end(*p, name="")
    f.skewer_end(*AA, name=H_A)
    f.skewer_end(*FF, name=H_F)
    f.skewer_end(*ST, name="")
    f.text(ST[0] - 9.0, ST[1] - 1.2, H_ST, "hn")
    for h in H_FR:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + (-8.0 if x < 40 or h == "S14" else 10.5), y - 1.2, h, "hn")
    f.line(hc[0] - 11, hc[1] - 11, hc[0] - 11, hc[1] + 11, "arr", True, True)
    f.line(72.0, 82.0, 72.0, 82.0 + STROKE, "arr", True, True)
    f.label(hc[0], hc[1] - 6, -108, 14, "손잡이", "start")
    f.label(-20.0, AA[1] - 6, -30, 14, "측면 레버(축 A)", "start")
    f.label(s["C"][0] - 30 + 60, FF[1], 108, 104, "반지름 막대 F·C", "start")
    f.label(s["D"][0] + 14, s["D"][1], -62, 160, "평행 막대 E·D", "end")
    f.label(s["P1"][0], 90.0, -62, 100, "C·D 막대", "end")
    f.label(s["P2"][0] - 5.5, 104.0, -62, 76, "측면 막대", "end")
    f.label(s["E"][0] + 6, s["E"][1] + 3, 108, 172, "십자머리 E", "start")
    f.label(EX + 3, s["E"][1] - 40, 108, 128, "피스톤 막대", "start")
    f.label(EX + 4, s["E"][1] + PS_TOP - 6, 108, 92, "피스톤", "start")
    f.label(RW_X1 - 3, 132.0, 108, 144, "곧은 자(긴 벽)", "start")
    f.label(LW_X0 + 3, 48.0, -62, 56, "실린더", "end")
    f.label(ST[0] - 2, ST[1], -62, 66, "멈춤 꼬치", "end")
    f.text(1105, 90, "앞뒤 차례(뒤판에서 앞으로)", "t", "start", px=True)
    for i, t in enumerate(["뒤판", "첫째 층: 측면 레버, 반지름 막대, 평행 막대", "둘째 층: C·D 막대, 측면 막대", "셋째 층: 십자머리와 피스톤, 안내틀", "맨 앞: 손잡이 기둥"]):
        f.text(1105, 116 + 22 * i, t, "s", "start", px=True)
    f.text(1105, 250, "꼬치", "t", "start", px=True)
    for i, (n, c) in enumerate(sorted(_by_len().items(), reverse=True)):
        f.text(1105, 274 + 20 * i, f"{n} mm {c}개", "s", "start", px=True)
    f.text(1105, 390, f"멈춤 고리: 2 mm {RINGS[2]}개", "s", "start", px=True)
    f.text(1105, 414, f"십자머리 오르내림 {STROKE:.0f} mm", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1200, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"lever": (330, 165, 3.2), "rbar": (800, 130, 3.0), "pbar": (1070, 130, 3.0), "cd": (100, 500, 3.0), "side": (260, 500, 3.0), "head": (430, 500, 3.0), "guide": (760, 510, 3.0)}
    more = {"lever": [f"축에서 가운데 핀 {AP1:g}, 끝 핀 {AP2:g}, 손잡이 {HAND_R:.0f}"], "rbar": [f"두 핀 사이 {BF:g}"], "pbar": [f"두 핀 사이 {AP2 - AP1:g}"],
            "cd": [f"아래에서 {CL:g}, {LL:.1f}"], "side": [f"두 핀 사이 {LL:.1f}"], "head": [f"폭 {2 * XH_HW:g}"], "guide": [f"벽 사이 {WALL_R - WALL_L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        if k in ("rbar", "pbar", "lever"):
            pass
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
    K.notes(g, 835, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.",
                     f"멈춤 고리: 2 mm {RINGS[2]}개. 더 살 것은 없어요. 뽑을 부품은 하나씩 일곱 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = {k: g for k, (g, _) in front(0.0).items()}
    lv, rb, pb, cd, sd, hd, gd = (q[k] for k in ("레버", "반지름", "평행", "CD", "측면", "머리", "틀"))
    s = state(0.0)
    base = [H_A, H_F, H_ST]
    steps = [
        dict(cap=T[0], sk=base),
        dict(cap=T[1], new=[lv, rb, pb], sk_old=base),
        dict(cap=T[2], new=[lv, rb], sk_old=base),
        dict(cap=T[3], new=[pb, cd], old=[lv, rb], sk_old=base),
        dict(cap=T[4], new=[sd], old=[lv, rb, pb, cd], sk_old=base),
        dict(cap=T[5], new=[hd], old=[lv, rb, pb, cd, sd], sk_old=base),
        dict(cap=T[6], new=[gd], old=[lv, rb, pb, cd, sd, hd], sk=H_FR, sk_old=base),
        dict(cap=T[7], old=[lv, rb, pb, cd, sd, hd, gd], sk_old=[*base, *H_FR], arrows=[(AA[0] + HAND_X - 12, AA[1] - 2, AA[0] + HAND_X - 12, AA[1] + 28), (72.0, 82.0, 72.0, 82.0 + STROKE)]),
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
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[sk_(SK_A, H_A, S["레버 축 꼬치"]), rg(S["레버 축 뒤 고리"]), sk_(SK_F, H_F, S["고정점 꼬치"]), rg(S["고정점 뒤 고리"]), sk_(SK_ST, H_ST, S["멈춤 꼬치"])]),
        dict(text=T[1], add=[pr("lever", m["측면 레버"]), pr("rbar", m["반지름 막대"]), pr("pbar", m["평행 막대"]),
                             sk_(SK_PIN, "레버 가운데", m["가운데 핀"]), sk_(SK_PIN, "레버 끝", m["끝 핀"]), sk_(SK_PIN, "C", m["C 핀"]), sk_(SK_PIN, "D", m["D 핀"]),
                             sk_(SK_E, "E", m["E 핀"]), sk_(SK_HA, "손잡이", m["손잡이 속심"])]),
        dict(text=T[2], add=[rg(S["레버 축 앞 고리"]), rg(S["고정점 앞 고리"]), rg(m["가운데 핀 사이 고리"]), rg(m["끝 핀 사이 고리"]), rg(m["C 핀 사이 고리"])]),
        dict(text=T[3], add=[rg(m["D 핀 사이 고리"]), rg(m["E 핀 사이 고리"]), pr("cd", m["C·D 막대"])]),
        dict(text=T[4], add=[pr("side", m["측면 막대"]), rg(m["가운데 핀 앞 고리"]), rg(m["끝 핀 앞 고리"]), rg(m["C 핀 앞 고리"]), rg(m["D 핀 앞 고리"])]),
        dict(text=T[5], add=[rg(m["E 핀 둘째 사이 고리"]), pr("head", m["십자머리"]), rg(m["E 핀 앞 고리"])]),
        dict(text=T[6], add=[pr("guide", S["안내틀"]), *[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR]]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
