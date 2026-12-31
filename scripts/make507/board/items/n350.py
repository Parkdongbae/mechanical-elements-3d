# 350 홈 레버 왕복 운동 — 출력만으로 만들기
# 위 핀(꼬치)은 고정. 아래 손잡이 핀(빨간 미끄럼 토막과 한 몸)을 옆으로 밀면 홈 레버가 위 핀을 받침 삼아 기울고,
# 레버 가운데 축이 달린 가로 막대가 같은 쪽으로 3분의 1만큼 움직인다.
# 가로 막대와 토막은 뒤판과 앞 안내판 사이 홈 속에 있고 레버만 안내판 앞에 있다(손가락이 끼는 모서리를 없앰).
# 원본(src/mm507/models/m350.ts, docs/mm507-sheets/350.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 레버 각은 반시계가 +(손잡이가 오른쪽이면 +).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 350
NAME = "홈 레버 왕복 운동"
MODEL = "m350"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_U = "K13"                                            # 위 핀(고정)
H_FR_L = ["D1", "D6", "D14", "F2", "F14"]
H_FR_R = ["P2", "P14", "R1", "R6", "R14"]
H_FR = H_FR_L + H_FR_R           # 안내판을 뒤판에 거는 꼬치
U = K.hole(H_U)
PY = 110.0                                             # 레버 축 높이(늘 같음)
LY = 50.0                                              # 손잡이 핀 높이(늘 같음)
XL = 50.0                                              # 손잡이 핀이 가운데에서 가는 거리
RATIO = (U[1] - PY) / (U[1] - LY)                      # 1/3
XP = XL * RATIO                                        # 레버 축(막대)이 가는 거리

PIN_D = 9.4                                            # 손잡이 핀(토막과 한 몸) 지름
SLOT_L = PIN_D + 0.5                                   # 레버 아래 홈 폭
SLIT_L = PIN_D + 0.6                                   # 안내판 아래 틈 폭
LW = 16.0                                              # 레버 폭
TH_MAX = math.atan(XL / (U[1] - LY)) / DEG
SU0, SU1 = 29.8, (U[1] - PY) / math.cos(TH_MAX * DEG) + 0.2      # 위 홈 끝 핀 자리(축에서 위로)
SL0, SL1 = 59.8, (PY - LY) / math.cos(TH_MAX * DEG) + 0.2        # 아래 홈 끝 핀 자리(축에서 아래로)

# 안내판(앞에서 본 것)
FR_HW, FR_Y0, FR_Y1 = 80.0, K.BASE_TOP, 160.0
BAR_HW, BAR_Y0, BAR_Y1 = 100.0, 84.0, 96.0              # 가로 막대 반길이, 아래, 위
WIN_HW, WIN_Y0, WIN_Y1 = 72.0, 86.0, 94.0               # 막대가 보이는 창(지름 10 손가락이 못 듦)
PSL = 3.0                                              # 레버 축 틈 반폭
POST_HW = 7.0
BLK_HW, BLK_HH = 28.0, 12.0                            # 미끄럼 토막 반길이, 반높이
PLAY = 0.3

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_S0, Z_S1 = 0.3, 6.3                                  # 막대, 토막
Z_P0, Z_P1 = 6.6, 9.6                                  # 안내판 앞판(뒤 턱은 0~6.6)
Z_L0, Z_L1 = 10.2, 16.2                                # 레버
Z_R0, Z_R1 = 16.3, 18.3                                # 앞 고리
Z_TIP = 45.0                                           # 손잡이 끝
Z_GRIP = Z_TIP - 7.5

SK_FR, SK_U, SK_PV = 15, 25, 20
Z_PV0 = 0.2
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def rounded(x0, y0, x1, y1, r=1.5):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def capsule(x0, x1, y, r):
    return unary_union([box(x0, y - r, x1, y + r), circ(r, (x0, y)), circ(r, (x1, y))])


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(x):
    """손잡이 핀 x → (레버 축 x, 레버 각 도: 반시계가 +, 축에서 위 핀까지, 축에서 아래 핀까지)"""
    th = math.atan(x / (U[1] - LY))
    return x * RATIO, th / DEG, (U[1] - PY) / math.cos(th), (PY - LY) / math.cos(th)


POSES = [float(v) for v in np.linspace(-XL, XL, 21)]
ASM = -XL                                              # 조립과 그림의 자세(원본 처음 자세: 손잡이가 왼쪽)


# ═════════════════ 평면 윤곽 ═════════════════
def lever_outline():
    """축이 원점, 위 핀 쪽이 +y"""
    return K.stadium((0, -SL1), (0, SU1), LW)


def lever_plan():
    up = K.stadium((0, SU0), (0, SU1), K.TURN_D)
    lo = K.stadium((0, -SL1), (0, -SL0), SLOT_L)
    return lever_outline().difference(unary_union([up, lo, K.turn_hole()]))


def pegs_xy():
    return [K.hole(h) for h in H_FR]


def frame_outline():
    return rounded(-FR_HW, FR_Y0, FR_HW, FR_Y1, 3.0)


def window():
    return capsule(-WIN_HW + 4, WIN_HW - 4, (WIN_Y0 + WIN_Y1) / 2, (WIN_Y1 - WIN_Y0) / 2)


def pivot_slit():
    return capsule(-XP, XP, PY, PSL)


def low_slit():
    return capsule(-XL, XL, LY, SLIT_L / 2)


def holes_plan():
    return unary_union([*(K.fit_hole(*c) for c in pegs_xy()), K.fit_hole(*U)])


def front_plan():
    return frame_outline().difference(unary_union([window(), pivot_slit(), low_slit(), holes_plan()]))


def channels():
    """뒤쪽에서 파낸 홈: 토막 홈, 막대 홈(양 끝이 열림), 기둥 자리"""
    return unary_union([box(-FR_HW - 1, LY - BLK_HH - PLAY, FR_HW + 1, LY + BLK_HH + PLAY),
                        box(-FR_HW - 1, BAR_Y0 - PLAY, FR_HW + 1, BAR_Y1 + PLAY),
                        box(-XP - POST_HW - PLAY, BAR_Y1, XP + POST_HW + PLAY, PY + POST_HW + PLAY)])


def back_plan():
    return frame_outline().difference(unary_union([channels(), holes_plan()]))


def bar_outline():
    """막대와 기둥(레버 축 x = 0 자리)"""
    return unary_union([rounded(-BAR_HW, BAR_Y0, BAR_HW, BAR_Y1, 2.0), box(-POST_HW, BAR_Y1 - 1, POST_HW, PY), circ(POST_HW, (0.0, PY), 96)])


def bar_plan():
    return bar_outline().difference(K.fit_hole(0.0, PY))


def bar_marks():
    return unary_union([box(s * x - 1.0, BAR_Y0 + 2.5, s * x + 1.0, BAR_Y1 - 2.5) for x in (0.0, 20.0, 40.0, 60.0, 80.0) for s in (-1, 1)])


def block_outline():
    """손잡이 핀이 원점"""
    return rounded(-BLK_HW, -BLK_HH, BLK_HW, BLK_HH, 2.0)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    return K.prism(front_plan(), Z_P0, Z_P1) + K.prism(back_plan(), 0.0, Z_P0 + 0.01)


@lru_cache(None)
def bar_local():
    return K.prism(bar_plan(), Z_S0, Z_S1) - K.prism(bar_marks(), Z_S1 - 0.8, Z_S1 + 1)


@lru_cache(None)
def block_local():
    return K.prism(block_outline(), Z_S0, Z_S1) + cyl(PIN_D / 2, Z_S1 - 0.01, Z_TIP, n=96)


@lru_cache(None)
def lever_local():
    return K.prism(lever_plan(), Z_L0, Z_L1)


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes_plan()), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "안내판": frame_asm(), "위 핀": sk(U, -K.BOARD_T, -K.BOARD_T + SK_U), "위 핀 고리": ring(U, Z_R0, 2.0)}
    for h, c in zip(H_FR, pegs_xy()):
        d[f"틀 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_FR)
    return d


def movers(x):
    xp, th, _, _ = state(x)
    at = (xp, PY)
    return {"가로 막대": bar_local().translate((xp, 0.0, 0.0)),
            "축 꼬치": sk(at, Z_PV0, Z_PV0 + SK_PV), "축 고리": ring(at, Z_R0, 2.0),
            "토막": block_local().translate((x, LY, 0.0)),
            "레버": lever_local().rotate((0, 0, th)).translate((at[0], at[1], 0))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="350-guide.stl", label="안내판 a(좌우 안내 홈과 틈, 뒤 턱이 한 몸)", count=1, make=lambda: flat_make(frame_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 뒤 턱이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="350-bar.stl", label="가로 막대(축 기둥과 한 몸)", count=1, make=lambda: flat_make(bar_local()), pose="눈금 홈이 위로 가게 눕혀 뽑아요(서포트 없이). 눈에 띄는 색이 좋아요"),
    dict(file="350-slider.stl", label="미끄럼 토막(손잡이 핀과 한 몸)", count=1, make=lambda: flat_make(block_local()), pose="토막을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이). 빨간색이 좋아요. 벽을 6겹으로 해요"),
    dict(file="350-lever.stl", label="홈 레버", count=1, make=lambda: flat_make(lever_local()), pose="눕혀서 뽑아요(서포트 없이). 밝은 노란색이 좋아요"),
]
SKEWERS = [
    dict(len=SK_PV, count=1, use="레버 축", at=["가로 막대"]),
    dict(len=SK_FR, count=len(H_FR), use="안내판을 뒤판에", at=list(H_FR)),
    dict(len=SK_U, count=1, use="위 핀(고정)", at=[H_U]),
]
RINGS = {2: 2}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="빨간 토막의 손잡이를 옆으로 밀면 홈 레버가 움직이지 않는 위 핀을 받침 삼아 기울어요. "
              "레버 가운데 축은 가로 막대에 달려 있어서 막대도 같은 쪽으로 움직여요. 축은 위 핀에 가까워서 손잡이가 간 거리의 3분의 1만 가요. "
              "두 핀은 긴 홈 속에서 미끄러지며 기울어진 만큼 길이를 맞춰요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. {SK_PV} mm 꼬치 1개를 가로 막대 기둥의 구멍에 뒤에서 꽂아 뒷면과 나란하게 해요.",
        "안내판을 뒤 턱이 위로 가게 책 두 권 사이에 걸쳐 놓아요(아래로 나올 핀과 꼬치 자리를 비워요). 가로 막대를 눈금이 아래로 가게 위쪽 홈에 넣고 꼬치를 좁은 틈으로 빼요. 미끄럼 토막은 손잡이 핀이 아래쪽 긴 틈으로 나가게 아래 홈에 넣어요.",
        f"막대와 토막이 빠지지 않게 잡고 안내판을 뒤판에 대요. 안내판 밑은 바닥판에 닿아요. {SK_FR} mm 꼬치 5개를 왼쪽 {', '.join(H_FR_L)} 구멍에 끝까지 꽂아요.",
        f"{SK_FR} mm 꼬치 5개를 오른쪽 {', '.join(H_FR_R)} 구멍에도 꽂아요. 토막과 막대가 좌우로 가볍게 움직이는지 밀어 봐요.",
        f"{SK_U} mm 꼬치 1개를 안내판 위쪽 가운데 구멍을 지나 {H_U} 구멍에 뒤판 뒷면까지 꽂아요. 이것이 움직이지 않는 위 핀이에요.",
        "홈 레버를 긴 아래 홈이 아래로 가게 들어요. 위 홈은 위 핀에, 가운데 구멍은 축 꼬치에, 아래 홈은 손잡이 핀에 함께 끼워요.",
        "위 핀과 축 꼬치 앞에 2 mm 멈춤 고리를 1개씩 끼워요. 고리는 레버에 살짝 닿을 만큼만 밀어요.",
        "아래 손잡이 끝을 잡고 옆으로 천천히 밀었다 당겨요. 레버가 기우는 모습과 양 끝으로 나온 막대가 얼마나 움직이는지 살펴봐요.",
    ],
    ask=["손잡이가 10 cm 가는 동안 가로 막대는 몇 cm 갈까요? 위 핀에서 레버 축까지와 손잡이 핀까지의 높이를 재어 비교해 봐요.",
         "위 핀과 손잡이 핀의 홈이 둥근 구멍이라면 레버가 움직일 수 있을까요?"],
    simplify=[
        "가로 막대와 축 기둥, 아래 미끄럼 토막은 안내판 속의 홈에 숨겼어요. 3D 모델에서는 훤히 보이지만, 여기서는 손가락이 레버와 막대 사이에 끼지 않게 하려는 거예요. 막대는 긴 창과 양 끝에서 보여요.",
        "책의 안내 a 두 개는 좌우로 긴 안내판 하나로 합쳤어요.",
        "아래 핀을 움직이는 손잡이는 책에 없어요. 핀을 빨간 미끄럼 토막과 한 몸으로 만들고 앞으로 길게 뺐어요.",
        "책과 모델은 손잡이 핀이 오른쪽으로 더 멀리 가지만, 여기서는 가운데에서 양쪽으로 똑같이 5 cm 가요.",
        f"막대와 손잡이가 가는 거리의 비는 3분의 1이에요(모델은 100분의 35). 레버는 {TH_MAX:.0f}도까지 기울어요(모델은 47도까지).",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "손잡이 핀이 있는 토막은 벽 6겹으로 더 튼튼하게 뽑아요. 홈 속과 토막, 막대의 옆면은 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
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
def weights():
    """(막대와 레버, 토막) 무게 N"""
    return (mass_g(bar_local()) + mass_g(lever_local())) * G9, mass_g(block_local()) * G9


ZL_MID = (Z_L0 + Z_L1) / 2
ZS_MID = (Z_S0 + Z_S1) / 2
BAR_SPAN = 2 * (FR_HW - XP)                            # 막대를 받치는 홈의 길이(가장 짧게 보아)


def bar_jam(th):
    """막대를 옆으로 1 N 밀 때 막대 홈의 걸림 N(마찰 1): 레버 힘의 위아래 몫 + 앞뒤, 위아래 비틀림"""
    return math.tan(abs(th) * DEG) + 2.0 * (ZL_MID - ZS_MID + PY - (BAR_Y0 + BAR_Y1) / 2) / BAR_SPAN


def hand_need(mu, slant):
    """손잡이 끝을 옆으로 미는 힘 N(가장 센 자리). 막대 끝에 1 N 짐, 홈과 두 홈 핀과 축의 마찰"""
    W, wk = weights()
    worst = 0.0
    for x in np.linspace(-XL, XL, 101):
        _, th, _, _ = state(float(x))
        c, s = math.cos(th * DEG), abs(math.sin(th * DEG))
        den_bar = 1.0 - mu * bar_jam(th)
        if den_bar <= 0:
            return math.inf
        F = (1.0 + mu * W) / den_bar                                   # 막대를 옆으로 미는 힘
        M = F / c                                                      # 축 핀이 받는 힘
        NL, RU = M * RATIO, M * (1.0 - RATIO)                          # 손잡이 핀, 위 핀
        dth = c * c / (U[1] - LY)                                      # 손잡이 1 mm 에 레버가 도는 각(rad)
        slide = RU * s * RATIO + NL * s * (1.0 - RATIO)                # 홈을 따라 미끄러지는 몫
        turn = ((M + RU) * K.TURN_D / 2 + NL * PIN_D / 2) * dth
        lever = F * RATIO + mu * (slide + turn)
        Ny = NL * math.sin(abs(th) * DEG)
        den = 1.0 - mu * 2.0 * (Z_TIP - ZL_MID) / (2 * BLK_HW)         # 손잡이 끝이 가장 나쁨
        if den <= 0:
            return math.inf
        H = (lever + mu * (Ny * (1.0 + 2.0 * (ZL_MID - ZS_MID) / (2 * BLK_HH)) + wk)) / den
        worst = max(worst, H / math.cos(slant * DEG))
    return worst


def mu_lock():
    """잠기기 시작하는 마찰 계수: (토막, 막대)"""
    return 2 * BLK_HW / (2.0 * (Z_TIP - ZL_MID)), min(1.0 / bar_jam(t) for t in (0.0, TH_MAX))


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    W_lever = Z_L1 - Z_L0
    return [("손잡이 핀 뿌리(앞 끝을 10 뉴턴으로 옆으로 밀 때)", X.post_stress(10.0 * (Z_TIP - Z_S1), PIN_D / 2), X.LIM_X),
            ("위 핀 꼬치(레버 자리를 50 뉴턴으로 밀 때)", X.skewer(H, ZL_MID - Z_P1, d, "외팔"), X.LIM_SK),
            ("레버 축 꼬치(레버 자리를 50 뉴턴으로 밀 때)", X.skewer(H, ZL_MID - Z_S1, d, "외팔"), X.LIM_SK),
            ("홈 레버 판 안 굽힘(막대가 걸린 채 손잡이를 10 뉴턴으로 밀 때)", 10.0 * (PY - LY) / (W_lever * (LW ** 3 - K.TURN_D ** 3) / (6 * LW)), X.LIM_P),
            ("홈 레버 아래 홈 옆벽(홈 옆을 10 뉴턴으로 벌릴 때)", 10.0 * (SL1 - SL0 + SLOT_L) / 8 / (W_lever * ((LW - SLOT_L) / 2) ** 2 / 6), X.LIM_P),
            ("축 기둥(기둥 위를 옆에서 50 뉴턴으로 밀 때)", H * (PY - BAR_Y1) / ((Z_S1 - Z_S0) * (2 * POST_HW) ** 2 / 6), X.LIM_P),
            ("막대 끝(홈 밖으로 나온 끝을 앞에서 10 뉴턴으로 누를 때)", 10.0 * (BAR_HW - FR_HW + XP) / ((BAR_Y1 - BAR_Y0) * (Z_S1 - Z_S0) ** 2 / 6), X.LIM_P),
            ("기둥의 꼬치 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((2 * POST_HW - K.FIT_D) * (Z_S1 - Z_S0)), X.LIM_P),
            ("안내판 홈 앞 얇은 판(10 뉴턴으로 누를 때)", 10.0 * (2 * BLK_HH) / 8 / (10.0 * (Z_P1 - Z_P0) ** 2 / 6), X.LIM_P)]


def pull():
    foot = unary_union([box(c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6) for c in pegs_xy()])
    pts = {"안내판 네 모서리": [(sx * FR_HW, y, Z_P1) for sx in (-1, 1) for y in (FR_Y0, FR_Y1)],
           "손잡이 끝": [(s * XL, LY, Z_TIP) for s in (-1, 0, 1)],
           "레버": [(U[0], U[1], Z_L1), (-XP, PY, Z_L1), (XP, PY, Z_L1)]}
    return X.anchor_pull(foot, pegs_xy(), pts)


# ═════════════════ 끼임 ═════════════════
WHY_PLAY = "핀과 홈, 막대와 홈의 놀음은 0.3 mm 안이라 윤곽 오차 0.3 mm 안에 듦"


def pinch_bodies(e):
    """손가락이 만나는 것 모두. 막대와 토막은 안내판 속에 있어도 통째로 넣고, 못 드는지는 규칙과 입체 확인이 가림"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    # 안내판 꼬치는 구멍에 꽂혀 앞면보다 0.6 mm 속에 있으므로 안내판과 한 덩어리로 넣음(따로 넣으면 앞판 속의 꼬치만 놓고 셈하게 됨)
    base = unary_union([front_plan(), back_plan(), *(circ(K.SKEWER_D / 2, c) for c in pegs_xy())])
    return {"레버": ("V", fat(lever_plan()), Z_L1),
            "손잡이 핀": ("K", fat(circ(PIN_D / 2)), Z_TIP),
            "미끄럼 토막": ("K", fat(block_outline()), Z_S1),
            "가로 막대": ("B", fat(bar_outline()), Z_S1),
            "축 고리": ("B", fat(circ(K.RING_OD / 2, (0.0, PY))), Z_R1),
            "위 핀 고리": ("fix", fat(circ(K.RING_OD / 2, U)), Z_R1),
            "안내판": ("fix", fat(base), Z_P1),
            "위 핀 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, U)), -K.BOARD_T + SK_U),
            "축 꼬치": ("B", fat(circ(K.SKEWER_D / 2, (0.0, PY))), Z_PV0 + SK_PV),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


def push_path():
    def fn(t, e):
        xp, th, _, _ = state(t)
        return {"V": (th, (xp, PY)), "K": (0.0, (t, LY)), "B": (0.0, (xp, 0.0))}
    return X.Path("손잡이를 끝에서 끝까지 밂", fn, -XL, XL, "swing", hand=[("K", (0.0, 0.0))], same="두 핀 높이와 위 핀 자리로 정해지고 뽑기 오차에 안 바뀜")


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [push_path()], no_play={g: WHY_PLAY for g in "VKB"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def lever_(x):
        xp, th, _, _ = state(x)
        c, s = math.cos(th * DEG), math.sin(th * DEG)
        return [np.array([xp + u * c - v * s, PY + u * s + v * c, Z_L1 + 0.05]) for v in np.arange(-55.0, 27.0, 6.0) for u in (-6.5, 6.5)]

    def bar_(x):
        xp = state(x)[0]
        pts = [np.array([xp + u, (WIN_Y0 + WIN_Y1) / 2, Z_S1 + 0.05]) for u in range(-95, 96, 10) if abs(xp + u) < WIN_HW - 4 or abs(xp + u) > FR_HW + 0.5]
        return pts

    def knob_(x):
        return [np.array([x + r * math.cos(a), LY + r * math.sin(a), Z_TIP + 0.05]) for r in (1.5, 3.5) for a in np.arange(0.0, 6.2, 0.8)]

    def pins_(x):
        xp = state(x)[0]
        return [np.array([cx + r * math.cos(a), cy + r * math.sin(a), Z_R1 + 0.05]) for cx, cy in ((xp, PY), U) for r in (3.5, 4.5) for a in np.arange(0.0, 6.2, 0.8)]

    def solids(x):
        return [m for k, m in {**statics(), **movers(x)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.3, 1.9, 5.2), (0.0, 1.28, 0.0), (0.0, 90.0, 10.0), 50.0)
    return X.seen({"홈 레버": lever_, "가로 막대": bar_, "손잡이 핀": knob_, "위 핀과 레버 축": pins_}, solids, [float(v) for v in np.linspace(-XL, XL, 7)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    pts = pegs_xy()
    rows.add("자리: 꼬치가 뒤판 구멍에, 안내판이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in (H_U, *H_FR)) and FR_Y0 >= K.BASE_TOP
             and all(back_plan().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c).difference(K.fit_hole(*c))) for c in [*pts, U]),
             f"위 핀 {H_U}, 안내판 꼬치 {', '.join(H_FR)}. 안내판 가로 {2 * FR_HW:g}, 높이 {FR_Y0:g}에서 {FR_Y1:g}, 꼬치 구멍 둘레 살 {K.MIN_WALL:g} 이상")
    fine = [float(v) for v in np.linspace(-XL, XL, 2001)]
    line, up, low = 0.0, [], []
    for x in fine:
        xp, th, su, sl = state(x)
        d = (-math.sin(th * DEG), math.cos(th * DEG))
        line = max(line, math.dist((xp + su * d[0], PY + su * d[1]), U), math.dist((xp - sl * d[0], PY - sl * d[1]), (x, LY)))
        up.append(su)
        low.append(sl)
    move = state(XL)[0] - state(-XL)[0]
    rows.add("요점: 위 핀, 레버 축, 손잡이 핀이 늘 한 직선이고 막대는 손잡이의 3분의 1만 같은 쪽으로 감",
             line < 1e-9 and abs(move / (2 * XL) - 1 / 3) < 1e-9 and all(state(a)[0] < state(b)[0] for a, b in zip(fine, fine[1:])),
             f"손잡이 {2 * XL:g} mm, 막대 {move:.1f} mm, 레버 {TH_MAX:.1f}도까지")
    rows.add("두 핀이 늘 홈 속(홈 끝에 안 닿음)", SU0 < min(up) and max(up) < SU1 and SL0 < min(low) and max(low) < SL1,
             f"위 핀 {min(up):.1f}에서 {max(up):.1f}(홈 {SU0:g}에서 {SU1:.1f}), 손잡이 핀 {min(low):.1f}에서 {max(low):.1f}(홈 {SL0:g}에서 {SL1:.1f}). 끝 여유 0.2 mm 이상")
    rows.add("막대 끝은 늘 안내판 밖, 토막은 안내 홈에 늘 34 mm 넘게 잠김, 창과 틈이 지름 10 손가락이 눌릴 만큼 넓지 않음",
             BAR_HW - XP > FR_HW + 2 and 2 * BLK_HW - max(0.0, XL + BLK_HW - FR_HW) >= 34 and WIN_Y1 - WIN_Y0 <= 8 and 2 * PSL <= 7 and SLIT_L <= 10.0,
             f"막대 끝은 안내판 밖으로 {BAR_HW - XP - FR_HW:.1f}에서 {BAR_HW + XP - FR_HW:.1f} mm, 창 {WIN_Y1 - WIN_Y0:g}, 축 틈 {2 * PSL:g}, 손잡이 틈 {SLIT_L:g} mm")
    worst = (99.0, "")
    for x in POSES:
        others = {k: v for k, v in {**S0, **movers(x)}.items() if k != "토막"}
        g = X.finger_gap((x, LY), PIN_D / 2, Z_TIP, others)
        worst = min(worst, g)
    rows.add("손잡이가 맨 앞, 쥔 손가락이 다른 것과 떨어짐", Z_TIP >= Z_R1 + X.FING_L and worst[0] >= X.FING_NEED,
             f"손잡이 끝이 고리보다 {Z_TIP - Z_R1:.1f} mm 앞, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    mk, mb = mu_lock()
    rows.add("안내가 안 잠김: 손잡이 끝을 밀 때 토막과 막대가 잠기는 마찰 계수가 0.847 넘음", min(mk, mb) >= X.LOCK_NEED,
             f"토막 {mk:.3f}(손잡이 끝에서 밂), 막대 {mb:.2f}(레버가 가장 기울 때)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 밀기": need}))
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 레버, 손잡이, 토막, 막대, 고리, 꼬치(안내판 꼬치는 안내판에 합침), 안내판, 뒤판, 바닥판(핀으로 이어진 짝도 통째로)")
    rows.stress(stress_rows(), note="손으로 미는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 곳을 누르는 힘은 10 뉴턴. 손잡이 핀은 앞 끝에서 밀었음")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(5 mm 마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"막대 앞": X.first_stop(m["가로 막대"], [S["안내판"]], f), "막대 뒤": X.first_stop(m["가로 막대"], [S["뒤판"]], b_),
            "토막 앞": X.first_stop(m["토막"], [S["안내판"]], f), "토막 뒤": X.first_stop(m["토막"], [S["뒤판"]], b_),
            "레버 앞": X.first_stop(m["레버"], [S["위 핀 고리"], m["축 고리"]], f), "레버 뒤": X.first_stop(m["레버"], [S["안내판"]], b_),
            "막대 위": X.first_stop(m["가로 막대"], [S["안내판"]], (0, 1, 0)), "막대 아래": X.first_stop(m["가로 막대"], [S["안내판"]], (0, -1, 0))}
    rows.add("안 빠짐: 안내판, 뒤판, 고리가 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    a = movers(ASM)
    od = X.assembly([S["안내판"]], [("가로 막대와 축 꼬치", a["가로 막대"] + a["축 꼬치"], back, 30), ("토막", a["토막"], back, 50)])
    unit = S["안내판"] + a["가로 막대"] + a["축 꼬치"] + a["토막"]
    todo = [("안내판 묶음", unit, z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 25) for h in H_FR), ("위 핀", S["위 핀"], z, 35),
            ("레버", a["레버"], z, 45), ("위 핀 고리", S["위 핀 고리"], z, 45), ("축 고리", a["축 고리"], z, 45)]
    od += X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(책상에서 잇고 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_FR <= Z_P1 and Z_PV0 + SK_PV >= Z_R1
              and -K.BOARD_T + SK_U >= Z_R1 and max(Z_PV0 + SK_PV, -K.BOARD_T + SK_U) <= 25)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 끝이 레버에 안 걸림", ok_len,
             f"{CUT_TXT}. 안내판 꼬치 끝 {-K.BOARD_T + SK_FR:g}(안내판 앞면 {Z_P1:g}), 축 꼬치 끝 {Z_PV0 + SK_PV:g}, 위 핀 끝 {-K.BOARD_T + SK_U:g}(고리 앞면 {Z_R1:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    body = [T[0].split("다듬어요.")[1], *T[1:]]
    used_ = sorted((int(x_), int(y_)) for t_ in body for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_U, *H_FR}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"안내판": ("#cbd5e1", "#475569"), "막대": ("#d6a94a", "#7c5a10"), "토막": ("#f87171", "#991b1b"), "레버": ("#fde047", "#854d0e")}


def front(x):
    """앞에서 본 모양"""
    xp, th, _, _ = state(x)
    bar = affinity.translate(bar_plan().difference(bar_marks()), xp, 0.0)
    fr = front_plan()
    lever = affinity.translate(affinity.rotate(lever_plan(), th, origin=(0, 0)), xp, PY)
    outside = box(-200, 0, -FR_HW, 200).union(box(FR_HW, 0, 200, 200))
    return {"안내판": fr, "막대속": affinity.translate(bar_outline(), xp, 0.0), "막대보임": bar.intersection(unary_union([window(), outside, pivot_slit()])),
            "토막속": affinity.translate(block_outline(), x, LY), "손잡이": circ(PIN_D / 2, (x, LY)), "레버": lever}


def draw_assembly():
    f = K.Fig(1660, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 옆으로 밀면 레버가 위 핀을 받침 삼아 기울고, 가로 막대는 같은 쪽으로 3분의 1만 움직여요", "s", "start", px=True)
    s = 3.9
    f.at(590, 760, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(-32.0)
    xp = state(-32.0)[0]
    f.path(g["안내판"], *COL["안내판"], 1.0, 0.95)
    f.path(g["막대속"], "none", COL["막대"][1], 0.9, 0.7)
    f.path(g["토막속"], "none", COL["토막"][1], 0.9, 0.8)
    f.path(g["막대보임"], *COL["막대"], 1.0, 1.0)
    f.path(g["레버"], *COL["레버"], 1.1, 0.93)
    f.path(g["손잡이"], *COL["토막"], 1.0, 1.0)
    for h in H_FR:
        c = K.hole(h)
        f.skewer_end(*c, name="")
        f.text(c[0] + (-9.0 if c[0] < 0 else 9.0), c[1] - 1.2, h, "hn", "end" if c[0] < 0 else "start")
    f.skewer_end(*U, name="")
    f.text(U[0] + 15, U[1] - 1.2, H_U, "hn", "start")
    f.skewer_end(xp, PY, name="")
    f.line(-XL, -8.0, XL, -8.0, "arr", True, True)
    f.line(-XP, 76.0, XP, 76.0, "arr", True, True)
    f.label(xp - 4, PY - 22, -126, 124, "홈 레버", "end")
    f.label(U[0] - 3, U[1] + 2, -126, 160, "위 핀(고정)", "end")
    f.label(xp - 3, PY + 2, -126, 110, "레버 축", "end")
    f.label(92 + xp, 90, 126, 104, "가로 막대", "start")
    f.label(FR_HW - 6, 122, 126, 132, "안내 a(안내판)", "start")
    f.label(-32.0 + 2, LY - 2, -126, 34, "아래 핀(손잡이)", "end")
    f.label(-32.0 + 22, LY, 126, 40, "빨간 미끄럼 토막(속)", "start")
    f.text(1290, 80, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 6.0
    x0 = 1300
    rows_ = [("위 핀", [(-6, 0, "뒤판"), (0, Z_P1, "안내판"), (Z_L0, Z_L1, "레버"), (Z_R0, Z_R1, "고리")], 160, (-6, -6 + SK_U)),
             ("레버 축", [(Z_S0, Z_S1, "기둥"), (Z_P0, Z_P1, "틈"), (Z_L0, Z_L1, "레버"), (Z_R0, Z_R1, "고리")], 300, (Z_PV0, Z_PV0 + SK_PV)),
             ("손잡이 핀", [(Z_S0, Z_S1, "토막"), (Z_P0, Z_P1, "틈"), (Z_L0, Z_L1, "레버"), (Z_L1, Z_TIP, "손잡이")], 440, (Z_S1, Z_TIP))]
    for nm, seg, y, length in rows_:
        f.raw(f'<text x="{x0}" y="{y - 32}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        fill = COL["토막"][0] if nm == "손잡이 핀" else "#d9b47a"
        f.raw(f'<rect x="{x0 + (length[0] + 6) * k:.1f}" y="{y - 4}" width="{(length[1] - length[0]) * k:.1f}" height="8" fill="{fill}" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            if lab != "손잡이":
                f.raw(f'<rect x="{x0 + (a + 6) * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 44
            f.raw(f'<text x="{x0 + ((a + b) / 2 + 6) * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"손잡이 {2 * XL:g} mm, 가로 막대 {2 * XP:.0f} mm", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 2개")):
        f.text(1290, 540 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"guide": (340, 350, 3.2), "bar": (980, 170, 2.8), "slider": (860, 440, 4.0), "lever": (1150, 500, 3.0)}
    more = {"guide": [f"창 높이 {WIN_Y1 - WIN_Y0:g}, 손잡이 틈 {SLIT_L:g}"], "bar": [f"높이(폭) {BAR_Y1 - BAR_Y0:g}, 두께 {Z_S1 - Z_S0:g}"],
            "slider": [f"핀 지름 {PIN_D:g}"], "lever": [f"폭 {LW:g}, 아래 홈 폭 {SLOT_L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 790, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 2개.",
                     "네 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    xp = state(ASM)[0]
    fr, bar, blk, pin, lv = q["안내판"], q["막대속"], q["토막속"], q["손잡이"], q["레버"]
    seenbar = q["막대보임"]
    rings = [circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c)) for c in (U, (xp, PY))]
    pins = [pin, circ(K.SKEWER_D / 2, (xp, PY))]
    base = [fr, seenbar, *pins]
    steps = [
        dict(cap=T[0], new=[bar.difference(K.fit_hole(xp, PY))], text=[(xp, PY + 14, "뒤에서 꼬치")]),
        dict(cap=T[1], new=[bar, blk], old=[fr], text=[(0.0, 30.0, "뒤에서 넣기")]),
        dict(cap=T[2], old=base, sk=H_FR_L),
        dict(cap=T[3], old=base, sk=H_FR_R, sk_old=H_FR_L),
        dict(cap=T[4], old=base, sk=[H_U], sk_old=H_FR),
        dict(cap=T[5], new=[lv], old=base, sk_old=[*H_FR, H_U]),
        dict(cap=T[6], new=rings, old=[fr, seenbar, lv, pin], sk_old=H_FR),
        dict(cap=T[7], old=[fr, seenbar, lv, pin, *rings], sk_old=H_FR, arrows=[(-XL, LY - 16, XL, LY - 16), (XL, LY - 16, -XL, LY - 16)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=350,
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
    return dict(turn=0, view=dict(az=34, el=14), steps=[
        dict(text=T[0], add=[pr("bar", m["가로 막대"]), sk_(SK_PV, "레버 축", m["축 꼬치"])]),
        dict(text=T[1], add=[pr("guide", S["안내판"]), pr("slider", m["토막"])]),
        dict(text=T[2], add=[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR_L]),
        dict(text=T[3], add=[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR_R]),
        dict(text=T[4], add=[sk_(SK_U, H_U, S["위 핀"])]),
        dict(text=T[5], add=[pr("lever", m["레버"])]),
        dict(text=T[6], add=[rg(2, S["위 핀 고리"]), rg(2, m["축 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
