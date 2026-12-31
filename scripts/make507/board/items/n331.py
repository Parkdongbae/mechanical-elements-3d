# 331 홈 십자머리 기관 — 출력만으로 만들기
# 바퀴(플라이휠)와 크랭크 핀은 한 몸으로 돌고, 핀에 끼운 둥근 굴림 바퀴 B가 십자머리 A의 가로 홈 속을 좌우로 미끄러진다.
# 십자머리는 양 끝이 두 기둥의 홈(안내 D)에 끼여 위아래로만 움직인다(연결 막대 없는 세로 스카치 요크). 아래의 막대 C와 피스톤은 십자머리와 한 몸.
# 홈 앞은 창살(따로 뽑아 핀으로 끼움)로 막아 손가락이 홈에 못 들어가게 한다. 실린더는 끼임 때문에 뺐다.
# 바퀴 뒤에는 축 받침(원판 + 통, 꼬치 넷)이 있어 손잡이를 밀 때의 축 꼬치 외팔 길이를 줄인다.
# 원본(src/mm507/models/m331.ts, kit/k331.ts, docs/mm507-sheets/331.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 크랭크 각은 반시계가 +, 0도는 핀이 오른쪽(180도가 책의 자세).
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

NO = 331
NAME = "홈 십자머리 기관"
MODEL = "m331"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K9"                                             # 크랭크(바퀴) 축
H_L = ["G1", "G2", "G4", "G14", "G15"]                              # 틀의 왼쪽 꼬치
H_R = ["O1", "O2", "O4", "O14", "O15"]                              # 틀의 오른쪽 꼬치
H_FR = H_L + H_R
H_BS = ["J8", "L8", "K10"]                                  # 축 받침의 꼬치(축 꼬치와 함께 넷)
CC = K.hole(H_C)
R = 20.0                                               # 크랭크 반지름
FW_R = 53.5                                            # 바퀴(플라이휠) 반지름

# 상자 B 와 핀(핀 가운데가 원점)
PIN_D, COLLAR_D = 10.0, 14.0
ROLL_D = 20.0                                          # 굴림 바퀴 B 의 바깥 지름(네모 상자면 홈에 마찰로 잠김)
BORE_B = PIN_D + 0.5                                   # B 의 구멍
ROLL = BORE_B / ROLL_D                                 # 굴러갈 때 홈 벽의 옆 마찰 = 마찰 계수 곱하기 이 비(핀 마찰만큼만)

# 십자머리 A(홈 가운데가 원점)
SLOT_HL = R + ROLL_D / 2 + 1.0                             # 홈의 반길이
SLOT_HH = ROLL_D / 2 + 0.25                            # 홈의 반높이(B 와 한쪽 0.25)
CH_W = 34.0                                            # 십자머리 반폭
CH_TOP, CH_BOT = 23.0, -52.0                           # 위 끝, 양 끝 치마의 아래 끝(길수록 덜 잠김)
ARCH_A, ARCH_TOP, ARCH_R = 29.5, -16.0, 6.0            # 아래 아치: 반폭, 천장 높이, 모서리 둥글기
GR_W = 29.5                                            # 창살 반폭(앞 기둥 턱과 0.5 틈)
GR_R = 3.2                                             # 창살 가운데 틈의 반높이(손잡이 꼬치가 지나감, 손가락은 못 들어감)
GR_Y0, GR_Y1 = 6.2, 10.0                                # 위아래 엿보기 틈(폭 3.8)
PEG_D, PEG_HOLE = 4.9, 5.0                             # 창살의 끼움 핀과 십자머리 구멍
PEG_AT = ((-18.0, 17.5), (18.0, 17.5))
ROD_W = 7.0
PW, PH, DP = 22.0, 12.0, 55.0                          # 피스톤 폭, 높이, 홈 가운데에서 피스톤 아래 끝까지
GUIDE_GAP = 0.25                                       # 기둥 홈의 한쪽 틈

# 틀(앞에서 본 것)
FR_W = 46.0                                            # 바깥 반폭
LIP_X = 30.0                                           # 홈 턱의 안쪽 끝
GR_X = CH_W + GUIDE_GAP                                # 홈 바닥
FR_Y0 = K.BASE_TOP
TOP_Y0, TOP_Y1 = 160.0, 167.0                          # 위 가로대
MID_W, MID_Y0, MID_Y1 = 39.1, 56.0, 144.0              # 기둥 가운데는 좁혀 바퀴가 보이게(꼬치 자리는 넓게)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_FW0, Z_FW1 = 6.5, 11.5                                # 바퀴 원판(뒤의 축 받침 통 앞에서 돎)
Z_HUB = 19.0                                           # 가운데 도톰한 통의 앞면
CB_R, CB_H = 5.5, 2.0                                  # 통 앞면의 오목한 자리(축 앞 고리)
Z_B0, Z_B1 = 18.0, 21.0                                # 뒤 틀 판(다리는 0~18)
Z_G0, Z_G1 = 21.0, 27.5                                # 홈(옆벽)
Z_S0, Z_S1 = 21.25, 27.25                              # 십자머리(막대, 피스톤까지 한 판)
Z_SL = Z_S1                                            # 창살의 뒷면
Z_F1 = 33.0                                            # 앞 틀 판의 앞면
BS_R, BS_T = 20.0, 2.0                                 # 축 받침: 뒤의 얇은 판
BOSS_R, BOSS_Z = 7.0, 6.25                             # 축 받침의 도톰한 통(축 꼬치를 앞쪽에서 붙듦)
Z_PIN1 = 27.0                                          # 핀의 앞 끝(창살보다 뒤)

SK_AX, SK_FR, SK_H, SK_BS = 25, 40, 35, 10
Z_AX0 = -K.BOARD_T                                     # 축 꼬치 뒤 끝(뒤판 뒷면과 나란히)
Z_BS0 = -K.BOARD_T - 2.0                               # 받침 꼬치 뒤 끝(뒤판 뒤로 2), 앞 끝은 받침판 앞면
Z_FR0 = -K.BOARD_T                                     # 틀 꼬치 뒤 끝(뒤판 뒷면과 나란히, 앞 끝은 앞면보다 1 mm 나옴)
Z_H0 = 13.5                                            # 손잡이 꼬치 뒤 끝(핀 속)
Z_H1 = Z_H0 + SK_H
Z_GRIP = (Z_F1 + Z_H1) / 2                           # 손잡이를 잡는 가운데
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


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(th):
    """크랭크 각 th(도) → (핀 (x, y), 십자머리 홈 가운데 높이)"""
    P = pol(R, th, CC)
    return P, P[1]


YC_LO, YC_HI = CC[1] - R, CC[1] + R
STROKE = YC_HI - YC_LO
TH0 = 180.0
POSES = [float(a) for a in range(0, 360, 15)]


# ═════════════════ 평면 윤곽 ═════════════════
def cross_outline():
    """십자머리 A(홈 가운데가 원점): 몸 + 아치 + 막대 C + 피스톤"""
    body = box(-CH_W, CH_BOT, CH_W, CH_TOP)
    body = body.difference(rounded(-ARCH_A, CH_BOT - 10.0, ARCH_A, ARCH_TOP, ARCH_R))
    rod = box(-ROD_W / 2, -DP + PH - 0.5, ROD_W / 2, ARCH_TOP + 1.0)
    piston = rounded(-PW / 2, -DP, PW / 2, -DP + PH, 2.0)
    return unary_union([body, rod, piston])


def slot_plan():
    return rounded(-SLOT_HL, -SLOT_HH, SLOT_HL, SLOT_HH, 1.0)


def peg_holes():
    return unary_union([circ(PEG_HOLE / 2, c) for c in PEG_AT])


def cross_plan():
    return cross_outline().difference(unary_union([slot_plan(), peg_holes()]))


def grill_slits():
    """앞 창살의 틈 셋: 가운데는 손잡이 꼬치 길, 위아래는 B 를 엿보는 창"""
    a = R + K.SKEWER_D / 2 + 1.0
    win = [rounded(x0, y0, x0 + 14.0, y0 + GR_Y1 - GR_Y0, 1.4) for x0 in (-23.0, -7.0, 9.0) for y0 in (GR_Y0, -GR_Y1)]      # 살을 받치는 기둥(폭 2)을 사이에 둠
    return unary_union([rounded(-a, -GR_R, a, GR_R, 2.5)] + win)


def face_plan():
    """창살(십자머리 앞에 붙는 판)"""
    return box(-GR_W, ARCH_TOP, GR_W, CH_TOP).difference(grill_slits())


def block_plan():
    return circ(ROLL_D / 2, n=128).difference(circ(BORE_B / 2, n=96))


def pegs_xy():
    return [K.hole(h) for h in H_FR]


def foot_plan(c):
    return box(c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6)


def holes_plan():
    return unary_union([K.fit_hole(*c) for c in pegs_xy()])


def sides(x0, y0, y1):
    """좌우 두 기둥(안쪽 끝 x0). 가운데 높이는 바깥을 MID_W 까지만"""
    g = unary_union([box(-FR_W, y0, -x0, y1), box(x0, y0, FR_W, y1)])
    return g.difference(unary_union([box(-FR_W - 1, MID_Y0, -MID_W, MID_Y1), box(MID_W, MID_Y0, FR_W + 1, MID_Y1)]))


def back_plan():
    return unary_union([sides(LIP_X, FR_Y0, TOP_Y1), box(-FR_W, TOP_Y0, FR_W, TOP_Y1)]).difference(holes_plan())


def feet_plan():
    return unary_union([foot_plan(c) for c in pegs_xy()]).difference(holes_plan())


def wall_plan():
    """홈 옆벽과 위 가로대"""
    return unary_union([sides(GR_X, FR_Y0, TOP_Y1), box(-FR_W, TOP_Y0, FR_W, TOP_Y1)]).difference(holes_plan())


def top_plan():
    """위 가로대와 박공"""
    return Polygon([(-FR_W, TOP_Y0), (FR_W, TOP_Y0), (FR_W, TOP_Y1 - 1.0), (0.0, 171.0), (-FR_W, TOP_Y1 - 1.0)])


def lip_plan():
    return unary_union([sides(LIP_X, FR_Y0, TOP_Y1), top_plan()]).difference(holes_plan())


def fly_recess():
    """바퀴살처럼 보이는 얕은 무늬(핀 자리는 피함)"""
    out = []
    for a in (90, 180, 270):
        out.append(Polygon([pol(15.0, a + d) for d in range(-30, 31, 5)] + [pol(42.0, a + d) for d in range(36, -37, -4)]))
    return unary_union(out)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def back_asm():
    return K.prism(back_plan(), Z_B0, Z_B1) + K.prism(feet_plan(), 0.0, Z_B0 + 0.01)


@lru_cache(None)
def front_asm():
    return K.prism(wall_plan(), Z_G0, Z_G1 + 0.01) + K.prism(lip_plan(), Z_G1, Z_F1)


@lru_cache(None)
def cross_local():
    return K.prism(cross_plan(), Z_S0, Z_S1)


@lru_cache(None)
def grill_local():
    m = K.prism(face_plan(), Z_SL, Z_F1)
    for c in PEG_AT:
        m += cyl(PEG_D / 2, Z_SL - 5.0, Z_SL + 0.01, c, 48)
    return m


@lru_cache(None)
def block_local():
    return K.prism(block_plan(), Z_S0, Z_SL - 0.25)


@lru_cache(None)
def fly_local():
    """바퀴 + 통 + 크랭크 핀(한 몸). 축이 원점, 핀은 (R, 0)"""
    m = K.prism(circ(FW_R, n=192), Z_FW0, Z_FW1) - K.prism(fly_recess(), Z_FW1 - 1.0, Z_FW1 + 1)
    m += cyl(8.0, Z_FW1 - 0.01, Z_HUB, n=96)
    m += cyl(COLLAR_D / 2, Z_FW1 - 1.01, Z_S0 - 0.25, (R, 0.0), 96) + cyl(PIN_D / 2, Z_S0 - 0.3, Z_PIN1, (R, 0.0), 96)
    m -= cyl(K.TURN_D / 2, -1, 40) + cyl(CB_R, Z_HUB - CB_H, Z_HUB + 1)
    return m - cyl(K.FIT_D / 2, Z_H0, 40, (R, 0.0))


def bear_plan():
    return circ(BS_R, CC, 96)


def bear_holes():
    return [CC, *(K.hole(h) for h in H_BS)]


@lru_cache(None)
def bear_asm():
    """축 받침: 뒤판에 붙는 얇은 원판 + 바퀴 속으로 들어가는 도톰한 통(한 몸)"""
    m = K.prism(bear_plan(), 0.0, BS_T) + cyl(BOSS_R, BS_T - 0.01, BOSS_Z, CC, 96)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in bear_holes()]), -1, 20)


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    holes = [*bear_holes(), *pegs_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "뒤 틀": back_asm(), "앞 틀": front_asm(), "축 받침": bear_asm(), "축 꼬치": sk(CC, Z_AX0, Z_AX0 + SK_AX), "축 앞 고리": ring(CC, Z_HUB - CB_H, 2.0)}
    for h, c in zip(H_FR, pegs_xy()):
        d[f"틀 꼬치 {h}"] = sk(c, Z_FR0, Z_FR0 + SK_FR)
    for h in H_BS:
        d[f"받침 꼬치 {h}"] = sk(K.hole(h), Z_BS0, Z_BS0 + SK_BS)
    return d


def movers(th):
    P, yc = state(th)
    at = lambda m: m.translate((P[0], P[1], 0.0))                              # noqa: E731
    return {"바퀴": fly_local().rotate((0, 0, th)).translate((CC[0], CC[1], 0)),
            "굴림 바퀴": at(block_local()), "손잡이 꼬치": sk(P, Z_H0, Z_H1),
            "십자머리": cross_local().translate((0.0, yc, 0.0)), "창살": grill_local().translate((0.0, yc, 0.0))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="331-bearing.stl", label="축 받침(원판 + 도톰한 통이 한 몸)", count=1, make=lambda: flat_make(bear_asm()), pose="넓은 원판을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="331-flywheel.stl", label="바퀴(플라이휠 + 크랭크 핀이 한 몸)", count=1, make=lambda: flat_make(fly_local()), pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="331-crosshead.stl", label="십자머리 A(가로 홈, 막대 C, 피스톤이 한 몸)", count=1, make=lambda: flat_make(cross_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="331-grill.stl", label="홈 앞 창살(끼움 핀 2개)", count=1, make=lambda: flat_make(grill_local().rotate((180, 0, 0))), pose="넓은 앞면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="331-block.stl", label="굴림 바퀴 B(둥근 고리)", count=1, make=lambda: flat_make(block_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="331-frame-back.stl", label="뒤 틀(네모 다리가 한 몸)", count=1, make=lambda: flat_make(back_asm().rotate((180, 0, 0))), pose="넓은 판을 바닥에 놓고 네모 다리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="331-frame-front.stl", label="앞 틀(기둥 D, 홈 옆벽이 한 몸)", count=1, make=lambda: flat_make(front_asm().rotate((180, 0, 0))), pose="넓은 앞면을 바닥에 놓고 옆벽이 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="바퀴 축 꼬치", at=[H_C]),
    dict(len=SK_FR, count=len(H_FR), use="틀 꼬치", at=list(H_FR)),
    dict(len=SK_BS, count=len(H_BS), use="축 받침 꼬치", at=list(H_BS)),
    dict(len=SK_H, count=1, use="손잡이 꼬치(크랭크 핀 속에 꽂음)", at=["바퀴의 핀"]),
]
RINGS = {2: 1, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="바퀴의 크랭크 핀은 동그라미를 그려요. 핀에 끼운 둥근 바퀴 B가 십자머리 A의 가로 홈 속을 좌우로 굴러가기 때문에 "
              "좌우 움직임은 홈이 받아 주고, 두 기둥 D 사이에 낀 십자머리는 위아래 움직임만 따라 해요. 연결 막대가 없어도 도는 운동이 곧은 운동이 돼요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 축 받침을 뒤판에 대고 {H_C} 구멍에 {SK_AX} mm 꼬치 1개를 뒤판 뒷면과 나란히 꽂아요. {', '.join(H_BS)} 구멍에는 {SK_BS} mm 꼬치 {len(H_BS)}개를 앞 끝이 받침판과 나란해지게 꽂아요.",
        "바퀴의 가운데 구멍을 축 꼬치에 끼워요. 바퀴는 받침의 통 앞에서 돌아요. 크랭크 핀이 축의 왼쪽에 오게 해요. 가운데 통의 오목한 자리에 2 mm 멈춤 고리를 밀어 넣어요.",
        "굴림 바퀴 B를 크랭크 핀에 끼워 핀의 턱에 닿게 밀어요. B가 핀 둘레를 잘 돌아야 해요.",
        "창살의 핀 2개를 십자머리 A의 구멍에 꾹 눌러 끼워요. 책상에 앞 틀을 옆벽이 위로 서게 놓고 그 사이에 십자머리를 창살이 아래로 가게 눕힌 뒤, 뒤 틀을 다리가 위로 서게 덮어요.",
        f"{SK_FR} mm 꼬치 5개를 앞 틀 쪽에서 왼쪽 구멍에 끼워 다리 끝까지만 밀어요. 틀을 뒤판의 {', '.join(H_L)} 구멍 앞에 대요. 이때 B가 십자머리 홈 속에 쏙 들어가게 해요.",
        f"{SK_FR} mm 꼬치 5개를 오른쪽에도 끼워 {', '.join(H_R)} 구멍에 밀어 넣어요. 왼쪽 꼬치도 끝이 뒤판 뒷면과 나란해질 때까지 모두 밀어 넣어요. 틀 밑은 바닥판에 닿아요.",
        f"{SK_H} mm 꼬치 1개를 창살 가운데 틈으로 넣어 크랭크 핀의 구멍에 끝까지 꽂아요. 이것이 손잡이예요. 십자머리를 밀어 보아 홈에서 잘 움직이는지 살펴요.",
        "앞으로 나온 꼬치 손잡이를 잡고 천천히 돌려요. 창살 틈으로 B가 홈 속을 좌우로 굴러가는 것이 보이고, 십자머리 A와 아래의 피스톤은 위아래로만 움직여요.",
    ],
    ask=["크랭크 핀은 좌우로도 움직이는데 십자머리는 왜 위아래로만 움직일까요? B는 어느 쪽으로 움직이나요?",
         "바퀴를 한 바퀴 돌리면 피스톤은 몇 번 올라갔다 내려올까요? 올라가는 높이는 크랭크 핀의 반지름과 어떤 관계일까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 김이 피스톤을 밀지만 여기서는 손잡이를 돌려 움직여요.",
        f"모델(책의 기계를 본뜬 3D 설계)의 크랭크 반지름 12.5 mm를 손잡이가 잘 돌게 {R:g} mm로 키웠어요. 오르내리는 높이는 {STROKE:g} mm예요.",
        f"크랭크 축은 모델 자리(높이 97.5 mm)에서 {H_C} 구멍(100 mm)으로 2.5 mm 올렸어요. 바퀴 반지름 53.5 mm는 모델과 같아요.",
        "모델의 네모난 저널 상자 B는 둥근 굴림 바퀴로 바꿨어요. 네모 상자는 홈 벽을 비벼서 잘 걸려요. 책의 설명처럼 크랭크 핀 둘레에서 도는 것은 같아요.",
        "홈 앞에 창살을 붙였어요. 손가락이 홈에 들어가 끼이지 않게 하고 B가 앞으로 빠지지 않게 해요. 모델의 홈은 앞이 열려 있어요.",
        "책 그림의 글자 A, B, C, D는 새기지 않았어요. 글자가 있는 앞면을 바닥에 대고 뽑기 때문이에요.",
        "바퀴 뒤에 축 받침을 새로 넣었어요. 앞으로 긴 손잡이를 밀 때 하나뿐인 축 꼬치가 덜 휘게 도톰한 통이 꼬치를 앞쪽에서 붙들어요.",
        "바퀴살 대신 막힌 원판에 얕은 무늬를 새겼어요. 살 사이에 손가락이 끼지 않게 하려는 거예요. 크랭크 팔은 바퀴와 한 몸이라 따로 없어요.",
        "모델의 X 자 버팀대와 그 가운데 축받이는 크랭크 핀이 도는 자리와 겹쳐서 뺐어요. 축은 뒤판과 축 받침에서만 받쳐요.",
        "기둥 가운데는 바퀴가 보이게 좁혔어요.",
        "모델의 기둥 홈은 한 덩어리지만 여기서는 뒤 틀, 앞 틀 두 겹을 겹쳐 홈을 만들어요. 기둥과 십자머리는 모델보다 넓어요.",
        "실린더, 누르개, 덮개는 뺐어요. 피스톤이 통 속으로 드나드는 모서리에 손가락이 낄 수 있어서예요. 피스톤은 막대 C 끝의 납작한 판이에요.",
        "십자머리 양 끝의 치마는 홈에서 덜 비틀리게 모델보다 길게 했어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "십자머리가 홈에서 뻑뻑하면 홈 옆벽 안쪽과 십자머리 양 끝을 사포로 살살 문질러요. 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "창살의 핀이 헐거우면 순간접착제를 아주 조금 써요(어른과 함께). 손잡이가 헐거워 빠지면 꼬치 끝에 종이테이프를 한 번 감아 꽂아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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


def load_n():
    """십자머리를 올릴 때 막는 짐 N: 제 무게 + 맨 끝 1 N"""
    return (mass_g(cross_local()) + mass_g(grill_local()) + mass_g(block_local())) * G9 + 1.0


ZM = (Z_S0 + Z_SL) / 2


def guide_contacts(up, th):
    """십자머리가 기둥 홈에서 닿을 수 있는 자리(홈 가운데가 원점). up: +1 올라감, -1 내려감. 짐은 움직임의 반대"""
    pts = []
    for sx in (-1.0, 1.0):
        for y in (CH_TOP, CH_BOT):
            pts.append(((sx * CH_W, y, ZM), (-sx, 0.0, 0.0), GUIDE_GAP))       # 홈 바닥
            for x in (LIP_X, CH_W):
                pts.append(((sx * x, y, Z_S1), (0.0, 0.0, -1.0), GUIDE_GAP))   # 앞 턱
                pts.append(((sx * x, y, Z_S0), (0.0, 0.0, 1.0), GUIDE_GAP))    # 뒤 턱
    return X.Contacts(pts, (np.array([0.0, -float(up), 0.0]), np.array([0.0, -40.0, ZM])), slide=(0.0, float(up), 0.0))


def push_force(mu, up, th, fr_sign):
    """B 가 홈 벽을 미는 곧은 힘 1 N 에 굴림 마찰(mu 곱하기 ROLL, 좌우 방향 fr_sign)을 더한 힘과 그 자리"""
    x = R * math.cos(th * DEG)
    return (np.array([mu * ROLL * fr_sign, float(up), 0.0]), np.array([x, up * SLOT_HH, ZM]))


def guide_lock():
    """잠기기 시작하는 마찰 계수(모든 크랭크 각, 올라갈 때와 내려갈 때, 상자 마찰 양쪽)"""
    best = (9.9, "")
    for th in range(0, 360, 15):
        for up in (1, -1):
            C = guide_contacts(up, th)
            for s in (-1.0, 1.0):
                v = X.first_lock(lambda m: C.spare(m, [push_force(m, up, th, s)]) > 0, step=0.05)
                if v < best[0]:
                    best = (v, f"크랭크 {th}도")
    return best


def lift_need(mu, th, W):
    """십자머리를 W 에 맞서 올리는 데 상자가 밀어야 하는 곧은 힘 N(좌우 마찰 방향 중 나쁜 쪽)"""
    s = 1.0 if math.sin(th * DEG) > 0 else -1.0                                # 올라갈 때 상자가 좌우로 가는 반대 방향
    s = -s if math.cos(th * DEG) > 0 else s
    worst = 0.0
    for fs in (-1.0, 1.0):
        C = guide_contacts(1, th)
        f, p = push_force(mu, 1, th, fs)
        worst = max(worst, C.need(mu, {"상자": (p, f)}, loads=[(np.array([0.0, -W, 0.0]), np.array([0.0, -40.0, ZM]))])["상자"])
    return worst


@lru_cache(None)
def journal():
    """바퀴 구멍(z = Z_FW0 부터 통의 오목한 자리 앞까지)을 받치는 축"""
    return X.Journal((Z_FW0, Z_FW0 + 1.0), (Z_HUB - CB_H - 1.0, Z_HUB - CB_H), (K.TURN_D / 2, K.TURN_D / 2), 4.5, 4.5)


def hands(th):
    P = pol(R, th)
    t = np.array([-math.sin(th * DEG), math.cos(th * DEG), 0.0])
    n = np.array([math.cos(th * DEG), math.sin(th * DEG), 0.0])
    out = {}
    for z, zn in ((Z_GRIP, "가운데"), (Z_H1, "끝")):
        p = np.array([P[0], P[1], z])
        out[f"{zn}"] = (p, t)
        for nm, d in (("밖", n), ("안", -n), ("앞", np.array([0, 0, 1.0])), ("뒤", np.array([0, 0, -1.0]))):
            out[f"{zn} {nm}으로 15도"] = (p, t * math.cos(15 * DEG) + d * math.sin(15 * DEG))
    return out


def turn_locks():
    return min(min(X.turn_lock(journal(), hands(float(th))).values()) for th in range(0, 360, 15))


def hand_need(mu):
    """손잡이를 돌리는 힘 N {자리: 가장 센 각의 값}"""
    W, J = load_n(), journal()
    wf = mass_g(fly_local()) * G9
    out = {}
    for th in range(0, 360, 10):
        F = lift_need(mu, float(th), W)                                        # 올라갈 때
        c = math.cos(th * DEG)
        sx = -math.copysign(1.0, math.sin(th * DEG)) if abs(math.sin(th * DEG)) > 1e-6 else 0.0   # 상자가 좌우로 가는 방향
        P = pol(R, th)
        # 핀이 받는 되미는 힘: 올라가는 쪽(c > 0)은 아래로 F, 내려가는 쪽은 같은 크기를 위로 받는다고 봄(무게가 돕는 것은 안 셈)
        up = 1.0 if c >= 0 else -1.0
        force = np.array([-mu * ROLL * F * sx, -up * F, 0.0])
        loads = [(force, np.array([P[0], P[1], ZM])), (np.array([0.0, -wf, 0.0]), np.array([0.0, 0.0, (Z_FW0 + Z_FW1) / 2]))]
        got = X.turn_need(J, mu, hands(float(th)), loads=loads, torque=mu * float(np.linalg.norm(force)) * PIN_D / 2)
        for k, v in got.items():
            out[k] = max(out.get(k, 0.0), float(v))
    return out


def bear_pull():
    """축 받침의 꼬치 넷이 받는 뽑는 힘: 손잡이 가운데·끝을 10 뉴턴"""
    pts = {f"손잡이를 {th}도에서 10 뉴턴으로": [(*pol(R, th, CC), z) for z in (Z_GRIP, Z_H1)] for th in range(0, 360, 45)}
    out = X.anchor_pull(bear_plan(), bear_holes(), pts, force=10.0)
    q = {"손잡이를 10 뉴턴으로": max(out.values())}
    return q


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    out = [("바퀴 축 꼬치(바퀴 테를 옆에서 50 뉴턴으로 누를 때, 받침 통의 앞 끝에서)", X.skewer(H, (Z_FW0 + Z_FW1) / 2 - BOSS_Z, d, "외팔"), X.LIM_SK),
           ("바퀴 축 꼬치(손잡이 가운데를 10 뉴턴으로 밀 때 젖히는 힘)", X.skewer(10.0, Z_GRIP - BOSS_Z, d, "외팔"), X.LIM_SK),
           ("축 받침 통의 층 사이(손잡이 가운데를 10 뉴턴으로 밀 때)", 10.0 * (Z_GRIP - BS_T) / X.wmod(2 * BOSS_R, K.FIT_D), X.LIM_X),
           ("축 받침판 굽힘(받침 꼬치 하나가 통의 둘레 밖에서 당길 때, 너비 8)", max(bear_pull().values()) * (min(math.dist(CC, K.hole(h)) for h in H_BS) - BOSS_R) / (8.0 * BS_T ** 2 / 6), X.LIM_P),
           ("손잡이 꼬치(10 뉴턴으로 돌릴 때)", X.skewer(10.0, Z_H1 - Z_PIN1, d, "외팔"), X.LIM_SK),
           ("크랭크 핀의 층 사이(턱 위 가는 곳, 손잡이 끝을 10 뉴턴으로 밀 때)", 10.0 * (Z_H1 - Z_S0) / X.wmod(PIN_D, K.FIT_D), X.LIM_X),
           ("크랭크 핀 뿌리의 층 사이(손잡이 끝을 10 뉴턴으로 밀 때)", 1.5 * 10.0 * (Z_H1 - Z_FW1) / X.wmod(COLLAR_D, K.FIT_D), X.LIM_X),
           ("크랭크 핀 뿌리(핀 끝을 50 뉴턴으로 누를 때)", 1.5 * H * (Z_PIN1 - Z_FW1) / X.wmod(COLLAR_D, K.FIT_D), X.LIM_X)]
    # 막대 C: 위는 십자머리, 아래 피스톤은 자유(한쪽만 받친 보)
    L = DP - PH + ARCH_TOP
    out.append(("막대 C 앞뒤 굽힘(아래 피스톤을 손가락 10 뉴턴으로 누를 때)", 10.0 * (L + PH / 2) / (ROD_W * (Z_S1 - Z_S0) ** 2 / 6), X.LIM_P))
    out.append(("막대 C 옆 굽힘(아래 피스톤을 옆으로 10 뉴턴으로 밀 때)", 10.0 * (L + PH / 2) / ((Z_S1 - Z_S0) * ROD_W ** 2 / 6), X.LIM_P))
    out.append(("창살의 끼움 핀(핀 2개가 50 뉴턴을 옆으로 나눠 받을 때)", H / 2 / (math.pi * PEG_D ** 2 / 4), X.LIM_X))
    out.append(("십자머리 홈 위아래의 살 가운데 얇은 쪽(가운데를 50 뉴턴으로 누를 때)", H * 2 * SLOT_HL / 8 / ((Z_S1 - Z_S0) * min(CH_TOP - SLOT_HH, -ARCH_TOP - SLOT_HH) ** 2 / 6), X.LIM_P))
    out.append(("기둥 홈의 턱(십자머리를 50 뉴턴으로 당겨 두 턱이 나눠 받을 때)", H / 2 * (GR_X - LIP_X) / (30.0 * (Z_F1 - Z_G1) ** 2 / 6), X.LIM_P))
    out.append(("창살 살(가운데를 손가락 10 뉴턴으로 누를 때)", 10.0 * 14.0 / 4 / ((GR_Y0 - GR_R) * (Z_F1 - Z_SL) ** 2 / 6), X.LIM_P))
    out.append(("기둥 가운데(옆으로 50 뉴턴으로 밀 때, 뒤 틀 판과 앞 틀이 저마다 받음)", H * (TOP_Y0 - FR_Y0) / 4 / (((Z_B1 - Z_B0) + (Z_F1 - Z_G1)) * (MID_W - LIP_X) ** 2 / 6 + (Z_G1 - Z_G0) * (MID_W - GR_X) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, Z_F1) for x in (-FR_W, 0.0, FR_W) for y in (FR_Y0 + 5, 95.0, TOP_Y1) if abs(x) > 1 or y > 150]
    return X.anchor_pull(unary_union([foot_plan(c) for c in pegs_xy()]), pegs_xy(), {"틀의 앞면": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    pil = sides(LIP_X, FR_Y0, TOP_Y0).difference(holes_plan())
    return {"바퀴": ("W", fat(circ(FW_R, n=192)), Z_FW1),
            "핀 턱": ("W", fat(circ(COLLAR_D / 2, (R, 0.0))), Z_S0 - 0.25),
            "크랭크 핀": ("W", fat(circ(PIN_D / 2, (R, 0.0))), Z_PIN1),
            "손잡이 꼬치": ("W", fat(circ(K.SKEWER_D / 2, (R, 0.0))), Z_H1),
            "굴림 바퀴": ("P", fat(circ(ROLL_D / 2, n=128)), Z_SL - 0.25),
            "십자머리": ("S", fat(cross_plan()), Z_S1),
            "창살": ("S", fat(face_plan()), Z_F1),
            "앞 기둥": ("fix", fat(pil), Z_F1),
            "앞 가로대": ("fix", fat(top_plan().difference(holes_plan())), Z_F1),
            "뒤 기둥": ("fix", fat(pil), Z_B1),
            "뒤 가로대": ("fix", fat(box(-FR_W, TOP_Y0, FR_W, TOP_Y1)), Z_B1),
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, CC)), Z_AX0 + SK_AX),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def finger_solids(path, t, e):
    """끼임 셈에서 뺀 자리를 실제 입체로 확인할 때의 입체 모두"""
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    def fn(t, e):
        P, yc = state(t)
        return {"W": (t, CC), "P": (0.0, P), "S": (0.0, (0.0, yc))}
    path = X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름으로 정해지고 뽑기 오차에 안 바뀜")
    why = "놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"
    flush = "창살의 앞면이 앞 기둥의 앞면과 같은 높이라 걸릴 턱이 없고, 창살 옆면과 기둥 사이는 0.5 mm"
    skip = {frozenset(("창살", "앞 기둥")): flush, frozenset(("창살", "뒤 기둥")): "뒤 기둥은 앞 기둥 뒤에 가려 있고 창살보다 뒤",
            frozenset(("십자머리", "앞 기둥")): "십자머리 판은 창살(반폭 29.5)과 앞 기둥 턱(30 밖)에 앞이 다 가려 드러난 모서리가 없음",
            frozenset(("십자머리", "뒤 기둥")): "뒤 기둥 턱은 같은 모양의 앞 기둥 턱 뒤에 가려 있고 십자머리 판의 드러난 모서리가 없음"}
    return X.Pinch(pinch_bodies, [path], skip=skip, no_play={"W": why, "P": why, "S": why}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def cross_(th):
        yc = state(th)[1]
        return [np.array([x, yc + y, Z_F1 + 0.05]) for x in (-27, -20, -8, 8, 20, 27) for y in (13.0, 21.0, -13.0)]

    def block_(th):
        P = state(th)[0]
        q = np.arange(-9.25, 9.5, 1.5)
        return [np.array([P[0] + x, P[1] + y, Z_SL - 0.2]) for x in q for y in q if BORE_B / 2 < math.hypot(x, y) < ROLL_D / 2 - 0.3]

    def piston_(th):
        yc = state(th)[1]
        return [np.array([x, yc - DP + PH / 2 + y, Z_S1 + 0.05]) for x in (-8, -4, 0, 4, 8) for y in (-4, 0, 4)]

    def fly_(th):
        return [np.array([*pol(FW_R * math.sqrt((i + 0.5) / 120.0), i * 137.508 + th, CC), Z_FW1 + 0.05]) for i in range(120)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.62, 6.0), (0.0, 1.62, 0.0), (0.0, 81.0, 20.0), 50.0)
    return X.seen({"십자머리 A": cross_, "굴림 바퀴 B": block_, "피스톤": piston_, "바퀴": fly_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_FR, *H_BS))
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위이고 뒤판 안", holes_ok and FR_Y0 >= K.BASE_TOP and min(c[1] - 6 for c in pegs_xy()) > K.BASE_TOP and CC[1] + FW_R <= K.BOARD_Y[1],
             f"바퀴 축 {H_C}, 틀 {', '.join(H_FR)}. 틀 높이 {FR_Y0:g}에서 171, 바퀴 {CC[1] - FW_R:g}에서 {CC[1] + FW_R:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    # 요점: 핀은 동그라미, 십자머리는 x 0 에서 위아래, 상자는 홈 속을 좌우
    fine = np.arange(0.0, 360.0, 1.0)
    st = [state(a) for a in fine]
    px = [p[0] - CC[0] for p, _ in st]
    ys = [y for _, y in st]
    rel = max(abs(p[1] - y) for p, y in st)
    rows.add("요점: 핀은 동그라미, 굴림 바퀴 B는 홈 속을 좌우로만, 십자머리는 기둥 사이에서 위아래로만, 오르내림이 크랭크 지름",
             abs((max(ys) - min(ys)) - 2 * R) < 0.01 and max(px) - min(px) > 2 * R - 0.01 and rel < 1e-9 and R >= 18,
             f"B 좌우 {max(px) - min(px):.1f} mm(홈 안에서), 십자머리 좌우 0 mm, 오르내림 {max(ys) - min(ys):.1f} mm, 핀과 홈 가운데의 높이 차 0(연결 막대 없음)")
    rows.add("B 는 늘 홈 안(끝에서 0.5 mm 넘게 남음), 위아래 틈 0.25 mm 로 한쪽 벽만 닿아 굴러감", SLOT_HL - R - ROLL_D / 2 >= 0.5 and abs(SLOT_HH - ROLL_D / 2 - 0.25) < 1e-9 and BORE_B - PIN_D >= 0.4 and ROLL < 1,
             f"홈 반길이 {SLOT_HL:g}, B 의 바깥 끝 {R + ROLL_D / 2:g}, B 구멍과 핀의 지름 차 {BORE_B - PIN_D:g}, 옆 마찰은 마찰 계수의 {ROLL:.2f}배")
    ends = {"창살 위 끝과 위 가로대": TOP_Y0 - (YC_HI + CH_TOP), "피스톤 아래 끝과 바닥판": YC_LO - DP - K.BASE_TOP, "치마 아래 끝과 바닥판": YC_LO + CH_BOT - K.BASE_TOP}
    rows.add("십자머리 끝은 늘 기둥 홈 속이고, 오가는 끝에서 마주 보는 것과 17 mm 이상 떨어짐", CH_W - LIP_X >= 3 and min(ends.values()) >= 17.0,
             f"끝이 턱에 {CH_W - LIP_X:g} mm 물림, " + ", ".join(f"{k} {v:g}" for k, v in ends.items()))
    lock_g, lock_g_at = guide_lock()
    lock_t = turn_locks()
    rows.add(*X.lock_row({"십자머리(기둥 홈)": {lock_g_at: float(lock_g)}, "바퀴(축)": {"손잡이를 15도 비스듬히": float(lock_t)}}))
    need = {m: hand_need(m) for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    fg = min((X.finger_gap(pol(R, th, CC), K.SKEWER_D / 2, Z_H1, {k: m for k, m in {**statics(), **movers(th)}.items() if k != "손잡이 꼬치"}) for th in range(0, 360, 30)), key=lambda q: q[0])
    rows.add("손잡이에 손가락(지름 16)을 댈 수 있음", fg[0] >= 0.5 and Z_H1 - Z_F1 >= 15 and R >= 18, f"가장 가까운 것 {fg[1]} {fg[0]:.1f} mm, 창살 앞으로 {Z_H1 - Z_F1:g} mm 나옴, 반지름 {R:g}")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4)])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 십자머리와 틀, 피스톤과 실린더, 바퀴")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")
    rows.pegs({**pull(), **{f"축 받침({k})": v for k, v in bear_pull().items()}}, len(H_FR) + len(bear_holes()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    slit = max(2 * GR_R, GR_Y1 - GR_Y0)
    rows.add("홈 앞 창살의 틈이 가는 손가락보다 좁음(7.5 mm 아래), 손잡이 꼬치는 틈에 안 닿음", slit < 7.5 and GR_R - K.SKEWER_D / 2 >= 0.4 and R + K.SKEWER_D / 2 + 1.0 < SLOT_HL,
             f"틈 폭 {2 * GR_R:g}, {GR_Y1 - GR_Y0:g}, 꼬치와 틈의 한쪽 여유 {GR_R - K.SKEWER_D / 2:.2f} mm")
    S, m = statics(), movers(TH0)
    stop = {"십자머리가 앞으로": X.first_stop(m["십자머리"], [S["앞 틀"]], (0, 0, 1)), "십자머리가 뒤로": X.first_stop(m["십자머리"], [S["뒤 틀"]], (0, 0, -1)),
            "굴림 바퀴가 뒤로": X.first_stop(m["굴림 바퀴"], [m["바퀴"]], (0, 0, -1)), "굴림 바퀴가 앞으로": X.first_stop(m["굴림 바퀴"], [m["창살"]], (0, 0, 1)),
            "바퀴가 앞으로": X.first_stop(m["바퀴"], [S["축 앞 고리"]], (0, 0, 1)), "바퀴가 뒤로": X.first_stop(m["바퀴"], [S["축 받침"]], (0, 0, -1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄). 창살 핀과 손잡이 꼬치는 꼭 끼는 힘으로 붙음", all(w > 0.05 and t < 0.6 for k, (t, w) in stop.items()),
             ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    b0 = movers(TH0)
    sub = X.assembly([S["앞 틀"]], [("창살", b0["창살"], back, 20), ("십자머리", b0["십자머리"], back, 20), ("뒤 틀", S["뒤 틀"], back, 20)])
    todo = [("축 받침", S["축 받침"], z, 30), ("축 꼬치", S["축 꼬치"], z, 30), *((f"받침 꼬치 {h}", S[f"받침 꼬치 {h}"], z, 30) for h in H_BS), ("바퀴", b0["바퀴"], z, 30), ("축 앞 고리", S["축 앞 고리"], z, 40),
            ("굴림 바퀴", b0["굴림 바퀴"], z, 30), ("틀 묶음", S["앞 틀"] + S["뒤 틀"] + b0["십자머리"] + b0["창살"], z, 40),
            *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 40) for h in H_FR), ("손잡이 꼬치", b0["손잡이 꼬치"], z, 40)]
    od = sub + X.assembly([S["뒤판"], S["바닥판"]], todo)
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    front = {"축": Z_AX0 + SK_AX, "틀": Z_FR0 + SK_FR, "받침": Z_BS0 + SK_BS}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 60 mm 이내, 뒤로 2 mm 이내로만 나옴, 꼬치 끝이 다음 층에 안 걸림",
             all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(*front.values(), Z_H1) <= 60 and Z_AX0 >= -K.BOARD_T - 2 and Z_FR0 >= -K.BOARD_T - 2 and Z_BS0 >= -K.BOARD_T - 2 and front["받침"] <= Z_FW0 - 0.2 and front["축"] < Z_S0 and Z_AX0 + SK_AX >= Z_HUB,
             f"{CUT_TXT}. 축 꼬치 뒤판 앞 {front['축']:g} mm(십자머리 뒷면 {Z_S0:g}), 틀 꼬치 {front['틀']:g} mm, 받침 꼬치 {front['받침']:g} mm(바퀴 뒷면 {Z_FW0:g}), 손잡이 끝 {Z_H1:g} mm, 틀 꼬치 뒤 끝 {Z_FR0:g}")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used = [(int(a), int(b)) for t_ in T for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and named == {H_C, *H_FR, *H_BS}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"바퀴": ("#94a3b8", "#334155"), "틀": ("#cbd5e1", "#475569"), "십자머리": ("#fde047", "#854d0e"), "상자": ("#fdba74", "#9a3412")}


def front(th):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    P, yc = state(th)
    mv = lambda g, x, y: affinity.translate(g, x, y)                           # noqa: E731
    fly = circ(FW_R, n=160).difference(K.turn_hole())
    return {"바퀴": mv(affinity.rotate(fly, th, origin=(0, 0)), *CC),
            "무늬": mv(affinity.rotate(fly_recess(), th, origin=(0, 0)), *CC),
            "뒤 틀": back_plan(), "십자머리": mv(cross_plan(), 0.0, yc), "상자": mv(block_plan(), *P),
            "앞 틀": lip_plan()}


def draw_assembly():
    f = K.Fig(1300, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "바퀴를 돌리면 바퀴 B가 홈 속을 좌우로 굴러가고, 십자머리 A와 피스톤은 위아래로만 움직여요", "s", "start", px=True)
    s = 4.2
    f.at(450, 840, s)
    f.board(cols=("E", "Q"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = 140.0
    g = front(th)
    P, yc = state(th)
    f.path(g["바퀴"], *COL["바퀴"], 1.0, 0.75)
    f.path(g["무늬"], "#7c8da3", "#64748b", 0.6, 0.75)
    f.path(g["뒤 틀"], "#e2e8f0", "#475569", 1.0, 0.9)
    f.path(g["십자머리"], *COL["십자머리"], 1.0, 1.0)
    f.path(g["상자"], *COL["상자"], 1.0, 1.0)
    f.path(affinity.translate(face_plan(), 0.0, yc), "#fef08a", "#854d0e", 1.0, 0.9)
    f.path(g["앞 틀"], *COL["틀"], 1.0, 0.9)
    f.skewer_end(*P, name="")
    f.skewer_end(*CC, name="")
    f.text(CC[0] - 7, CC[1] - 2, H_C, "hn")
    for h in H_FR:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + (-9.5 if x < 0 else 9.5), y - 1.2, h, "hn")
    f.arc_arrow(CC[0], CC[1], 31.0, 200, 250)
    f.line(52.0, yc - 14, 52.0, yc + 14, "arr", True, True)
    f.label(P[0], P[1] + 4, -80, 162, "손잡이(크랭크 핀)", "end")
    f.label(P[0] - 6, P[1] - 5, -80, 142, "굴림 바퀴 B", "end")
    f.label(-18.0, yc + 12, -80, 122, "십자머리 A", "end")
    f.label(-40.0, 140.0, -80, 102, "기둥 안내 D", "end")
    f.label(-40.0, 76.0, -80, 70, "바퀴(플라이휠)", "end")
    f.label(2.0, yc - 30, 58, 62, "막대 C", "start")
    f.label(2.0, yc - DP + PH / 2, 58, 34, "피스톤", "start")
    f.label(20.0, yc + 2, 58, 130, "창살", "start")
    f.label(SLOT_HL - 3, yc, 58, 152, "가로 홈", "start")
    # 옆에서 본 앞뒤 차례
    f.text(860, 90, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 7.0
    rows_ = [("바퀴 축", [(0, BOSS_Z, "받침"), (Z_FW0, Z_FW1, "바퀴"), (Z_FW1, Z_HUB - CB_H, "통"), (Z_HUB - CB_H, Z_HUB, "고리 2")], (Z_AX0, Z_AX0 + SK_AX), 150),
             ("크랭크 핀", [(Z_FW0, Z_FW1, "바퀴"), (Z_FW1, Z_S0, "턱"), (Z_S0, Z_SL, "B"), (Z_SL, Z_F1, "창살")], (Z_H0, Z_H1), 270),
             ("틀", [(0, Z_B0, "다리"), (Z_B0, Z_B1, "뒤 틀"), (Z_S0, Z_S1, "십자머리"), (Z_G1, Z_F1, "앞 틀")], (Z_FR0, Z_FR0 + SK_FR), 390)]
    for nm, seg, (a0, a1), y in rows_:
        f.raw(f'<text x="860" y="{y - 26}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        x0 = 930
        f.raw(f'<rect x="{x0 + a0 * k:.1f}" y="{y - 3}" width="{(a1 - a0) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 44
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    f.text(860, 480, f"손잡이를 한 바퀴 돌리면 피스톤이 {STROKE:g} mm 올라갔다 내려와요", "s", "start", px=True)
    f.text(860, 505, f"꼬치: {CUT_TXT}", "s", "start", px=True)
    f.text(860, 530, "멈춤 고리: 2 mm 1개", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1320, 780)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"flywheel": (190, 270, 3.2), "crosshead": (490, 270, 3.4), "block": (720, 160, 5.0), "grill": (720, 380, 3.4),
          "frame-back": (940, 330, 2.6), "frame-front": (1190, 330, 2.6), "bearing": (490, 620, 3.0)}
    more = {"bearing": [f"통 지름 {2 * BOSS_R:g}"], "flywheel": [f"핀은 가운데에서 {R:g}", f"핀 지름 {PIN_D:g}"], "crosshead": [f"홈 {2 * SLOT_HL:g} 곱 {2 * SLOT_HH:g}", f"피스톤 폭 {PW:g}"],
            "block": [f"구멍 지름 {BORE_B:g}"], "frame-back": [f"홈 턱 사이 {2 * LIP_X:g}"],
            "frame-front": [f"홈 바닥 사이 {2 * GR_X:g}"],
            "grill": [f"끼움 핀 지름 {PEG_D:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3 / s * 3, hw, -hh - 3 / s * 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 765, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.   더 살 것은 없어요."], x=20)
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(TH0)
    P, yc = state(TH0)
    fly, bk, cr, bl, fr = q["바퀴"].difference(q["무늬"]), q["뒤 틀"], affinity.translate(face_plan(), 0.0, yc), q["상자"], q["앞 틀"]
    sub = [fly, bk, cr, fr]
    steps = [
        dict(cap=T[0], new=[bear_plan()], sk=[H_C, *H_BS]),
        dict(cap=T[1], new=[fly], sk_old=[H_C, *H_BS], spin=[(CC[0], CC[1], 30.0, 150, 210)]),
        dict(cap=T[2], new=[bl], old=[fly], sk_old=[H_C]),
        dict(cap=T[3], new=[fr, cr, bk]),
        dict(cap=T[4], old=[fly, bk, cr, fr, bl], sk=H_L),
        dict(cap=T[5], old=[fly, bk, cr, fr, bl], sk=H_R, sk_old=H_L),
        dict(cap=T[6], new=[circ(K.SKEWER_D / 2, P)], old=sub + [bl], sk_old=H_FR),
        dict(cap=T[7], old=sub + [bl], sk_old=H_FR, spin=[(CC[0], CC[1], 30.0, 200, 290)], arrows=[(52, yc - 18, 52, yc + 18)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(TH0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=-32, el=16), steps=[
        dict(text=T[0], add=[pr("bearing", S["축 받침"]), sk_(SK_AX, H_C, S["축 꼬치"]), *[sk_(SK_BS, h, S[f"받침 꼬치 {h}"]) for h in H_BS]]),
        dict(text=T[1], add=[pr("flywheel", m["바퀴"]), rg(2, S["축 앞 고리"])]),
        dict(text=T[2], add=[pr("block", m["굴림 바퀴"])]),
        dict(text=T[3], add=[pr("frame-front", S["앞 틀"]), pr("crosshead", m["십자머리"]), pr("grill", m["창살"]), pr("frame-back", S["뒤 틀"])]),
        dict(text=T[4], add=[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_L]),
        dict(text=T[5], add=[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_R]),
        dict(text=T[6], add=[sk_(SK_H, "손잡이", m["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
