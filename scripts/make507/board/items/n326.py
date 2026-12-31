# 326 미끄럼 안내 평행 운동 — 출력만으로 만들기
# 크랭크 원판이 돌면 연결 막대가 좌우로 기울지만, 막대 끝의 미끄럼쇠 A 는 틀의 곧은 세로 홈을 타서 곧게만 오르내린다. 피스톤 막대와 피스톤은 미끄럼쇠와 한 몸.
# 원본(src/mm507/models/m326.ts, kit/k326.ts, docs/mm507-sheets/326.md)과 다르게 한 것은 GUIDE.simplify.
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

NO = 326
NAME = "미끄럼 안내 평행 운동"
MODEL = "m326"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K14"                                            # 크랭크 축
H_FR_L = ["H1", "H2", "H7", "H9", "H10"]                  # 틀의 왼쪽 다리 꼬치
H_FR_R = ["N1", "N2", "N7", "N9", "N10"]                  # 틀의 오른쪽 다리 꼬치
H_FR = H_FR_L + H_FR_R
CC = K.hole(H_C)
R = 18.0                                               # 크랭크 반지름(손잡이가 핀에 서므로 18 이상)
L = 61.0                                               # 연결 막대의 두 핀 사이
RD = 26.0                                              # 크랭크 원판 반지름

# 미끄럼쇠(핀 가운데가 원점)
SW, SH = 10.0, 14.0                                    # 홈 속 몸의 폭, 높이
SH_LO = 6.0                                            # 핀에서 몸 아래 끝까지(위는 SH - SH_LO = 8): 가장 낮을 때도 몸이 실린더 창 위에 있음
FW = 18.0                                              # 뒤 날개와 앞 덮개의 폭
PR_W = 6.0                                             # 피스톤 막대 폭
PW, PH = 24.0, 3.8                                     # 피스톤 폭, 높이
CV_R, CV_CUT = 10.5, -6.0                              # 앞 덮개: 핀이 가운데인 둥근 판의 아래를 평평하게 자름(창 위 끝보다 늘 위)
KEY_W, KEY_Y0, KEY_Y1, KEY_GAP = 5.0, 5.0, 7.8, 0.15     # 미끄럼쇠의 네모 돌기: 덮개가 꼬치 둘레로 돌지 못하게 함(틈은 한쪽)
DP = 43.0                                              # 핀에서 피스톤 윗면까지
SLOT_GAP, BORE_GAP = 0.25, 0.5                         # 홈과 실린더의 한쪽 틈

# 틀(앞에서 본 것)
SLOT_HW = SW / 2 + SLOT_GAP
BORE_HW = PW / 2 + BORE_GAP
BORE_Y0, BORE_Y1 = 23.4, 64.5                          # 실린더 자리(뚫린 창)
SLOT_Y1 = 117.0
FR_Y0, FR_Y1 = K.BASE_TOP, 123.0
FR_FLAT, FR_SH = 5.5, 115.8                            # 틀 윗변: 가운데 평평한 곳의 반폭, 비스듬히 내려온 어깨 높이(연결 막대와 만나는 각을 벌림)
FR_W0, FR_W1 = 38.0, 36.0                              # 아래, 위의 반폭

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_D0, Z_D1 = 2.1, 10.0                                 # 크랭크 원판
CB_R, CB_H = 5.5, 2.0                                  # 원판 앞면의 오목한 자리(축 앞 고리가 들어감)
Z_F0, Z_F1 = 6.0, 14.0                                 # 틀 판(뒤는 네모 다리 0~6). 앞면이 20 mm 꼬치 끝과 나란함
Z_S0, Z_FL, Z_S1 = 3.2, 5.7, 14.3                      # 미끄럼쇠: 뒷면, 날개 앞면, 몸 앞면
Z_CV1 = 16.8                                           # 덮개 앞면
Z_R0, Z_R1 = 18.2, 22.7                                # 연결 막대
Z_END = 24.8                                           # 앞 고리의 앞면

SK_AX, SK_SL, SK_PIN = 20, 25, 40
Z_PIN0 = 2.0                                           # 크랭크 핀 꼬치의 뒤 끝(원판 뒷면과 나란히)
Z_GRIP = (Z_END + Z_PIN0 + SK_PIN) / 2                 # 손잡이를 잡는 가운데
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
    """크랭크 각 th(도) → (크랭크 핀 (x, y), 미끄럼쇠 핀 높이, 막대 기울기 도: 반시계가 +)"""
    P = pol(R, th, CC)
    sy = P[1] - math.sqrt(L * L - (P[0] - CC[0]) ** 2)
    beta = -math.atan2(P[0] - CC[0], P[1] - sy) / DEG
    return P, sy, beta


SY_LO, SY_HI = CC[1] - L - R, CC[1] - L + R
BETA_MAX = math.asin(R / L) / DEG
POSES = [float(a) for a in range(0, 360, 15)]


# ═════════════════ 평면 윤곽 ═════════════════
def frame_outline():
    return Polygon([(-FR_W0, FR_Y0), (FR_W0, FR_Y0), (FR_W1, FR_SH), (FR_FLAT, FR_Y1), (-FR_FLAT, FR_Y1), (-FR_W1, FR_SH)])


def window_plan():
    return unary_union([rounded(-BORE_HW, BORE_Y0, BORE_HW, BORE_Y1, 0.8), box(-SLOT_HW, BORE_Y1 - 1.0, SLOT_HW, SLOT_Y1)])


def pegs_xy():
    return [K.hole(h) for h in H_FR]


def frame_plan():
    g = frame_outline().difference(window_plan())
    return g.difference(unary_union([K.fit_hole(*c) for c in pegs_xy()]))


def foot_plan(c):
    return box(c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6)


def feet_plan():
    """네모 다리를 모두 합친 것에서 꼬치 구멍을 뺀 모양(이웃한 다리는 한 덩어리)"""
    return unary_union([foot_plan(c) for c in pegs_xy()]).difference(unary_union([K.fit_hole(*c) for c in pegs_xy()]))


def slide_main():
    """홈 앞쪽 층(핀이 원점): 몸 + 피스톤 막대 + 피스톤"""
    return unary_union([box(-SW / 2, -SH_LO, SW / 2, SH - SH_LO), box(-PR_W / 2, -DP - 0.5, PR_W / 2, 0), rounded(-PW / 2, -DP - PH, PW / 2, -DP, 1.8)])


def slide_back():
    """뒤 층: 날개 + 피스톤 막대 + 피스톤"""
    return unary_union([rounded(-FW / 2, -SH_LO, FW / 2, SH - SH_LO), slide_main()])


def cover_plan():
    return circ(CV_R, n=128).intersection(box(-CV_R, CV_CUT, CV_R, CV_R)).difference(box(-KEY_W / 2 - KEY_GAP, KEY_Y0 - KEY_GAP, KEY_W / 2 + KEY_GAP, KEY_Y1 + KEY_GAP))


def rod_plan():
    """아래 핀이 원점, 위 핀이 (0, L)"""
    g = unary_union([K.stadium((0, 0), (0, L), 9.0), circ(6.0), circ(6.0, (0, L))])
    return g.difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, L)]))


def disk_recess():
    out = []
    for a in (90, 180, 270):
        out.append(Polygon([pol(10.0, a + d) for d in range(-32, 33, 4)] + [pol(21.0, a + d) for d in range(32, -33, -4)]))
    return unary_union(out)


# ═════════════════ 입체(조립 좌표, 축이나 핀이 원점) ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(frame_plan(), Z_F0, Z_F1)
    return m + K.prism(feet_plan(), 0.0, Z_F0 + 0.01)


@lru_cache(None)
def slider_local():
    m = K.prism(slide_back(), Z_S0, Z_FL) + K.prism(slide_main(), Z_FL - 0.01, Z_F1)
    m += K.prism(box(-SW / 2, -SH_LO, SW / 2, SH - SH_LO), Z_F1 - 0.01, Z_S1)
    m += K.prism(box(-KEY_W / 2, KEY_Y0, KEY_W / 2, KEY_Y1), Z_S1 - 0.01, Z_CV1)
    return m - cyl(K.FIT_D / 2, -1, 60)


@lru_cache(None)
def cover_local():
    return K.prism(cover_plan().difference(K.fit_hole()), Z_S1, Z_CV1)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), Z_R0, Z_R1)


@lru_cache(None)
def disk_local():
    """크랭크 원판: 가운데는 도는 구멍, (R, 0)은 꼬치가 꼭 끼는 구멍"""
    m = K.prism(circ(RD, n=160), Z_D0, Z_D1) - cyl(K.TURN_D / 2, -1, 30) - cyl(K.FIT_D / 2, -1, 30, (R, 0.0))
    return m - K.prism(disk_recess(), Z_D1 - 1.0, Z_D1 + 1) - cyl(CB_R, Z_D1 - CB_H, Z_D1 + 1)


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    holes = [CC, *pegs_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "틀": frame_asm(), "축 꼬치": sk(CC, -K.BOARD_T, -K.BOARD_T + SK_AX), "축 뒤 고리": ring(CC, 0.0, 2.0), "축 앞 고리": ring(CC, Z_D1 - CB_H, 2.0)}
    for h, c in zip(H_FR, pegs_xy()):
        d[f"틀 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_AX)
    return d


def movers(th):
    P, sy, beta = state(th)
    at = lambda m: m.translate((0.0, sy, 0.0))                                 # noqa: E731
    return {"크랭크 원판": disk_local().rotate((0, 0, th)).translate((CC[0], CC[1], 0)),
            "손잡이 꼬치": sk(P, Z_PIN0, Z_PIN0 + SK_PIN),
            "핀 고리 뒤": ring(P, Z_D1, 4.0), "핀 고리 앞": ring(P, Z_D1 + 4.0, 4.0), "핀 앞 고리": ring(P, Z_END - 2.0, 2.0),
            "연결 막대": rod_local().rotate((0, 0, beta)).translate((0.0, sy, 0.0)),
            "미끄럼쇠": at(slider_local()), "덮개": at(cover_local()),
            "미끄럼쇠 꼬치": at(sk((0.0, 0.0), Z_S0, Z_S0 + SK_SL)), "미끄럼쇠 앞 고리": at(ring((0.0, 0.0), Z_END - 2.0, 2.0))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="326-frame.stl", label="세로 홈 틀(홈, 실린더 창, 네모 다리가 한 몸)", count=1, make=lambda: flat_make(frame_asm().rotate((180, 0, 0))), pose="넓은 앞면을 바닥에 놓고 네모 다리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="326-slider.stl", label="미끄럼쇠 A(피스톤 막대, 피스톤과 한 몸)", count=1, make=lambda: flat_make(slider_local()), pose="날개가 있는 넓은 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="326-cover.stl", label="미끄럼쇠 덮개(아래가 평평한 둥근 판)", count=1, make=lambda: flat_make(cover_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="326-crank.stl", label="크랭크 원판(바퀴)", count=1, make=lambda: flat_make(disk_local()), pose="오목한 무늬가 위로 가게 눕혀 뽑아요(서포트 없이)"),
    dict(file="326-rod.stl", label="연결 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="크랭크 축 꼬치", at=[H_C]),
    dict(len=SK_AX, count=len(H_FR), use="틀 다리 꼬치", at=list(H_FR)),
    dict(len=SK_SL, count=1, use="미끄럼쇠 핀 꼬치", at=["미끄럼쇠"]),
    dict(len=SK_PIN, count=1, use="크랭크 핀 겸 손잡이 꼬치", at=["크랭크 원판"]),
]
RINGS = {2: 4, 4: 2}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
STROKE = SY_HI - SY_LO

GUIDE = dict(
    principle="손잡이를 돌리면 크랭크 핀은 동그라미를 그리고, 연결 막대는 왼쪽 오른쪽으로 기울어요. "
              "하지만 막대 끝의 미끄럼쇠 A는 곧은 세로 홈 속에 있어서 위아래로만 움직여요. 그래서 한 몸인 피스톤 막대와 피스톤도 곧게 오르내려요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 틀 뒤에서 미끄럼쇠를 홈과 창에 맞춰 끼워요. 넓은 날개는 틀 뒤에 남아요.",
        f"틀 앞에 덮개를 평평한 쪽이 아래로 가게 대고 미끄럼쇠의 네모 돌기를 덮개의 네모 구멍에 끼운 다음, {SK_SL} mm 꼬치 1개를 뒤에서 밀어 날개 뒷면과 나란하게 해요. 미끄럼쇠가 홈에서 위아래로 잘 움직이는지 밀어 봐요.",
        f"틀의 네모 다리를 뒤판에 대요. 틀 밑은 바닥판에 닿아요. {SK_AX} mm 꼬치 5개를 왼쪽 {', '.join(H_FR_L)} 구멍에 끝이 틀 앞면과 나란해질 때까지 꽂아요.",
        f"{SK_AX} mm 꼬치 5개를 오른쪽 {', '.join(H_FR_R)} 구멍에도 똑같이 꽂아요. 틀이 흔들리지 않으면 잘된 거예요.",
        f"{H_C} 구멍에 {SK_AX} mm 꼬치 1개를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 끼워요. 고리는 뒤판에 닿게 밀어요.",
        f"{SK_PIN} mm 꼬치 1개를 크랭크 원판의 옆 구멍에 뒤에서 밀어 뒷면과 나란하게 해요. 원판의 가운데 구멍을 축 꼬치에 끼우고, 앞의 오목한 자리에 2 mm 멈춤 고리를 밀어 넣어요.",
        "긴 꼬치에 4 mm 고리 2개를 끼워요. 연결 막대의 한쪽 구멍은 긴 꼬치에, 다른 쪽 구멍은 미끄럼쇠 꼬치에 끼워요. 두 꼬치 앞에 2 mm 고리를 1개씩 끼워요.",
        "앞으로 나온 긴 꼬치 끝을 손잡이로 잡고 천천히 돌려요. 연결 막대는 기울고, 미끄럼쇠와 피스톤은 곧게 오르내려요.",
    ],
    ask=["크랭크 핀은 왼쪽 오른쪽으로도 움직이는데 피스톤은 왜 위아래로만 움직일까요?",
         "크랭크가 한 바퀴 도는 동안 피스톤은 몇 번 올라가고 내려올까요? 올라가는 높이는 크랭크의 어느 길이와 같을까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 김이 피스톤을 밀지만 여기서는 손잡이를 돌려 피스톤을 움직여요.",
        "실린더는 둥근 통 대신 틀에 뚫은 네모 창이에요. 피스톤이 앞에서 잘 보여요.",
        "뒤의 큰 바퀴(플라이휠)와 크랭크 팔은 작은 원판 하나로 합쳤어요. 무거운 바퀴처럼 힘을 모아 두지는 않아요.",
        f"모델(책의 기계를 본뜬 3D 설계)의 크랭크 반지름은 12.5 mm인데 손잡이가 잘 돌게 {R:g} mm로 키웠어요. 연결 막대는 크랭크의 3.8배에서 {L / R:.1f}배가 되어 {BETA_MAX:.0f}도까지 기울어요. 오르내리는 높이는 {STROKE:g} mm예요.",
        f"크랭크 축은 모델 자리(높이 114.5 mm)에서 {H_C} 구멍(150 mm)으로 올렸고, 원판 윗부분은 뒤판보다 3 mm 올라가요.",
        "책과 모델의 홈 면은 따로 붙인 쇠판이지만 여기서는 틀에 뚫은 홈 자체예요. 뒤 날개와 앞 덮개가 미끄럼쇠가 빠지지 않게 해요.",
        "틀의 윗변을 산처럼 비스듬히 깎고 덮개를 둥글게 한 것은 움직이는 부품 사이에 손가락이 세게 끼지 않게 하려는 거예요.",
        "홈과 미끄럼쇠 사이에 한쪽 0.25 mm 틈이 있어서 피스톤 끝은 조금 흔들릴 수 있고, 그때는 창의 옆벽이 함께 받쳐 줘요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "미끄럼쇠가 홈에서 뻑뻑하면 홈 안쪽과 미끄럼쇠 옆면의 거친 곳을 사포로 살살 문질러요. 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "돌릴 때는 피스톤이 지나는 창 속에 손가락을 넣지 않아요. "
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


ARM_Z = (Z_R0 + Z_R1) / 2 - (Z_F0 + Z_F1) / 2          # 막대가 미는 높이에서 홈 가운데까지
ARM_X = 2 * SLOT_HW                                    # 비틀림을 받는 두 곳의 옆 거리(좁게 잡은 쪽)


def jam_factor(beta):
    """옆 힘이 만드는 마찰(1 N 오르내림 힘에 대해): 홈 벽 + 앞뒤 비틀림"""
    return math.tan(abs(beta) * DEG) * (1.0 + 2.0 * ARM_Z / ARM_X)


def load_n():
    return (mass_g(slider_local()) + mass_g(cover_local()) + mass_g(rod_local())) * G9 + 1.0


def hand_need(mu, slant):
    """손잡이를 돌리는 힘 N(가장 센 각). 끝에 1 N 짐, 홈 마찰, 세 관절 마찰"""
    W, worst = load_n(), 0.0
    for th in np.arange(0.0, 360.0, 5.0):
        _, sy, beta = state(th)
        dsy = abs(state(th + 0.5)[1] - state(th - 0.5)[1]) / DEG          # mm / rad
        Q = W / (1.0 - mu * jam_factor(beta))
        joint = mu * Q / math.cos(beta * DEG) * K.TURN_D / 2 * 3.0
        worst = max(worst, (Q * dsy + joint) / (R * math.cos(slant * DEG)))
    return worst


def mu_lock():
    return 1.0 / jam_factor(BETA_MAX)


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    out = [("크랭크 축 꼬치(원판을 50 뉴턴으로 누를 때)", X.skewer(H, (Z_D0 + Z_D1) / 2, d, "외팔"), X.LIM_SK),
           ("손잡이 꼬치(10 뉴턴으로 돌릴 때)", X.skewer(10.0, Z_GRIP - Z_D1, d, "외팔"), X.LIM_SK),
           ("크랭크 핀(막대 가운데를 50 뉴턴으로 눌러 두 핀이 나눠 받을 때)", X.skewer(H / 2, (Z_R0 + Z_R1) / 2 - Z_D1, d, "외팔"), X.LIM_SK),
           ("미끄럼쇠 핀(같은 힘)", X.skewer(H / 2, (Z_R0 + Z_R1) / 2 - Z_CV1, d, "외팔"), X.LIM_SK)]
    # 피스톤 막대: 옆으로는 창의 벽이 0.6 mm 에서 받침
    arm, th = DP - SH_LO, Z_F1 - Z_S0
    inert = th * PR_W ** 3 / 12
    push = min(H, 3 * 3500.0 * inert * BORE_GAP / arm ** 3)
    out.append(("피스톤 막대 옆 굽힘(창의 벽에 닿을 때까지 밀 때)", push * arm / (th * PR_W ** 2 / 6), X.LIM_P))
    out.append(("피스톤 막대 앞뒤 굽힘(창으로 손가락이 10 뉴턴으로 누를 때)", 10.0 * arm / (PR_W * th ** 2 / 6), X.LIM_P))
    out.append(("연결 막대(50 뉴턴으로 당길 때 구멍 둘레)", X.KT_HOLE * H / ((12.0 - K.TURN_D) * (Z_R1 - Z_R0)), X.LIM_P))
    out.append(("틀의 홈 옆 기둥(가운데를 50 뉴턴으로 옆으로 밀 때)", H * 90.0 / 4 / ((Z_F1 - Z_F0) * (FR_W1 - SLOT_HW) ** 2 / 6), X.LIM_P))
    out.append(("미끄럼쇠 날개(앞으로 50 뉴턴으로 당길 때)", H / 2 * (FW / 2 - SLOT_HW) / 2 / (SH * (Z_FL - Z_S0) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, Z_F1) for x in (-FR_W1, 0.0, FR_W1) for y in (FR_Y0 + 5, 65.0, FR_SH) if abs(x) > 1] + [(0.0, FR_Y1, Z_F1)]
    foot = unary_union([foot_plan(c) for c in pegs_xy()])
    return X.anchor_pull(foot, pegs_xy(), {"틀의 앞면": front})


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌
WHY_PLAY = "놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"
# 핀으로 이어진 짝: (몸, 그 좌표의 핀 자리) 둘
PINNED = [(("연결 막대", (0.0, 0.0)), ("피스톤", (0.0, 0.0)))]
# 한쪽 몸의 윤곽이 통째로 핀 둘레 PIN_R 안인 핀 짝: 도려내면 남는 것이 없음(검사 「핀 둘레」에서 확인)
INSIDE = [("덮개", cover_plan), ("미끄럼쇠 고리", lambda: circ(K.RING_OD / 2))]


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"크랭크 원판": ("W", fat(circ(RD, n=160)), Z_D1),
            "손잡이 꼬치": ("W", fat(circ(K.SKEWER_D / 2, (R, 0.0))), Z_PIN0 + SK_PIN),
            "핀 고리": ("W", fat(circ(K.RING_OD / 2, (R, 0.0))), Z_END),
            "연결 막대": ("R", fat(rod_plan()), Z_R1),
            "덮개": ("S", fat(cover_plan()), Z_CV1),
            "피스톤": ("S", fat(slide_main()), Z_F1),
            "미끄럼쇠 고리": ("S", fat(circ(K.RING_OD / 2)), Z_END),
            "틀": ("fix", fat(frame_outline().difference(window_plan())), Z_F1),
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, CC)), -K.BOARD_T + SK_AX),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def turn_path():
    def fn(t, e):
        _, sy, beta = state(t)
        return {"W": (t, CC), "R": (beta, (0.0, sy)), "S": (0.0, (0.0, sy))}
    return X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름과 막대 길이로 정해지고 뽑기 오차에 안 바뀜")


def solids_for_finger(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    skip = {frozenset((a, b)): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for (a, _), (b, _) in PINNED}
    skip.update({frozenset(("연결 막대", n)): "같은 핀으로 이어진 짝이고 이 몸의 윤곽이 모두 핀 둘레 반지름 11 안이라 도려내면 남는 것이 없음" for n, _ in INSIDE})
    return X.Pinch(pinch_bodies, [turn_path()], skip=skip, no_play={g: WHY_PLAY for g in "WRS"}, rules=True, confirm=X.no_finger(solids_for_finger))


@lru_cache(None)
def pin_pinch(i):
    (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
    return X.Pinch(bodies, [turn_path()], no_play={g: WHY_PLAY for g in "RS"}, rules=True, confirm=X.no_finger(solids_for_finger))


# ═════════════════ 검사 ═════════════════
def seen():
    def slide_(th):
        sy = state(th)[1]
        return [np.array([x, sy + y, Z_CV1 + 0.05]) for x in (-7, -5, 5, 7) for y in (-5, 0, 5)]

    def piston_(th):
        sy = state(th)[1]
        return [np.array([x, sy - DP - PH / 2 + y, Z_F1 + 0.05]) for x in (-9, -5, 5, 9) for y in (-1.5, 1.5)]

    def rod_(th):
        _, sy, beta = state(th)
        return [np.array([*pol(s, 90 + beta, (0.0, sy)), Z_R1 + 0.05]) for s in np.arange(10.0, L - 8.0, 3.0)]

    def crank_(th):
        return [np.array([*pol(r, a + th, CC), Z_D1 + 0.05]) for a in range(60, 330, 20) for r in (15.0, 23.0)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.72, 5.4), (0.0, 1.72, 0.0), (0.0, 90.0, 12.0), 50.0)
    return X.seen({"미끄럼쇠": slide_, "피스톤": piston_, "연결 막대": rod_, "크랭크 원판": crank_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_FR))
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위", holes_ok and FR_Y0 >= K.BASE_TOP and min(c[1] - 6 for c in pegs_xy()) > K.BASE_TOP,
             f"크랭크 축 {H_C}, 틀 다리 {', '.join(H_FR)}. 틀 높이 {FR_Y0:g}에서 {FR_Y1:g}, 원판 위 끝 {CC[1] + RD:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    # 요점: 막대는 기울고 미끄럼쇠는 곧게
    fine = np.arange(0.0, 360.0, 1.0)
    st = [state(a) for a in fine]
    px = [p[0] - CC[0] for p, _, _ in st]
    sys_ = [s for _, s, _ in st]
    dist = [math.hypot(p[0], p[1] - s) for p, s, _ in st]
    end = [pol(L, 90 + b, (0.0, s)) for _, s, b in st]
    link = max(math.dist(q, p) for q, (p, _, _) in zip(end, st))
    stroke = max(sys_) - min(sys_)
    rows.add("요점: 크랭크 핀은 좌우로 오가는데 미끄럼쇠는 홈 가운데 선에서만 오르내림, 오르내림이 크랭크 지름",
             abs(stroke - 2 * R) < 0.01 and max(px) - min(px) > 2 * R - 0.01 and max(abs(d - L) for d in dist) < 1e-6 and link < 1e-6,
             f"크랭크 핀 좌우 {max(px) - min(px):.1f} mm, 미끄럼쇠 좌우 0 mm(홈의 한쪽 틈 {SLOT_GAP:g}), 오르내림 {stroke:.1f} mm, 막대 기울기 {BETA_MAX:.1f}도까지(원본 15.3), 막대 길이 {L:g}이 늘 같음")
    rows.add("미끄럼쇠는 늘 홈 안, 피스톤은 늘 실린더 창 안(끝에서 0.5 mm 넘게 남음)",
             SY_LO - SH_LO >= BORE_Y1 + 0.5 - 1e-9 and SY_HI + SH - SH_LO <= SLOT_Y1 - 0.5 and SY_LO - DP - PH >= BORE_Y0 + 0.5 and SY_HI - DP <= BORE_Y1 - 0.5,
             f"미끄럼쇠 {SY_LO - SH_LO:g}에서 {SY_HI + SH - SH_LO:g}(홈 {BORE_Y1:g}에서 {SLOT_Y1:g}), 피스톤 {SY_LO - DP - PH:g}에서 {SY_HI - DP:g}(창 {BORE_Y0:g}에서 {BORE_Y1:g})")
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", R >= 18 and Z_PIN0 + SK_PIN >= Z_END + 15, f"반지름 {R:g} mm, 앞 고리 앞으로 {Z_PIN0 + SK_PIN - Z_END:g} mm 나옴")
    rows.add("홈이 안 잠김: 옆 힘과 앞뒤 비틀림의 마찰을 넣어 잠기는 마찰 계수가 0.847 넘음", mu_lock() >= X.LOCK_NEED,
             f"잠기기 시작하는 마찰 계수 {mu_lock():.2f}(막대 {BETA_MAX:.1f}도, 막대가 홈 가운데보다 {ARM_Z:.1f} mm 앞, 비틀림은 옆 거리 {ARM_X:.1f} mm 로 받는다고 봄)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 피스톤과 실린더 창, 연결 막대와 틀, 덮개와 틀")
    for i, ((a, _), (b, _)) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[pj[i]]]), f"손가락 끼임(핀 관절): {a}와 {b}, 핀 둘레 반지름 {PIN_R:g} 밖")
    reach = {n: max(math.hypot(*c) for c in f().exterior.coords) + 0.3 for n, f in INSIDE}
    rows.add("핀 둘레: 연결 막대와 따로 빼는 덮개, 미끄럼쇠 고리는 통째로 핀 둘레 안", max(reach.values()) <= PIN_R,
             ", ".join(f"{n}의 가장 먼 점 {v:.1f} mm(윤곽이 0.3 mm 클 때)" for n, v in reach.items()) + f", 빼는 반지름 {PIN_R:g}")
    turned = min(X.hit(cover_local().rotate((0, 0, a)), slider_local()) for a in (-12.0, 12.0))
    rows.add("덮개가 안 돎: 네모 돌기가 막음(12도 돌려 봄)", turned > 0.5, f"양쪽으로 12도 돌리면 돌기와 겹침 {turned:.1f} 세제곱 mm")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(90.0)
    stop = {"미끄럼쇠가 앞으로": X.first_stop(m["미끄럼쇠"], [S["틀"]], (0, 0, 1)), "미끄럼쇠가 뒤로": X.first_stop(m["덮개"], [S["틀"]], (0, 0, -1)),
            "원판이 앞으로": X.first_stop(m["크랭크 원판"], [S["축 앞 고리"]], (0, 0, 1)), "원판이 뒤로": X.first_stop(m["크랭크 원판"], [S["축 뒤 고리"]], (0, 0, -1)),
            "막대가 앞으로": X.first_stop(m["연결 막대"], [m["핀 앞 고리"], m["미끄럼쇠 앞 고리"]], (0, 0, 1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 0.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    z = (0, 0, 1)
    b0 = movers(0.0)
    sub = X.assembly([S["틀"]], [("미끄럼쇠", b0["미끄럼쇠"], (0, 0, -1), 20), ("덮개", b0["덮개"], z, 20), ("미끄럼쇠 꼬치", b0["미끄럼쇠 꼬치"], (0, 0, -1), 25)])
    todo = [("틀 묶음", S["틀"] + b0["미끄럼쇠"] + b0["덮개"] + b0["미끄럼쇠 꼬치"], z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 25) for h in H_FR),
            ("축 꼬치", S["축 꼬치"], z, 25), ("축 뒤 고리", S["축 뒤 고리"], z, 25), ("원판과 손잡이 꼬치", b0["크랭크 원판"] + b0["손잡이 꼬치"], z, 30),
            ("축 앞 고리", S["축 앞 고리"], z, 45), ("핀 고리 뒤", b0["핀 고리 뒤"], z, 45), ("핀 고리 앞", b0["핀 고리 앞"], z, 45), ("연결 막대", b0["연결 막대"], z, 45),
            ("핀 앞 고리", b0["핀 앞 고리"], z, 45), ("미끄럼쇠 앞 고리", b0["미끄럼쇠 앞 고리"], z, 45)]
    od = sub + X.assembly([S["뒤판"], S["바닥판"]], todo)
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    front = {"축": SK_AX - K.BOARD_T, "틀 다리": SK_AX - K.BOARD_T}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 60 mm 이내, 꼬치 끝이 다음 층에 안 걸림",
             all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(front.values()) <= 60 and SK_AX - K.BOARD_T < Z_R0 and Z_S0 + SK_SL >= Z_END and Z_PIN0 + SK_PIN <= 60,
             f"{CUT_TXT}. 축과 틀 꼬치는 뒤판 앞 {SK_AX - K.BOARD_T:g} mm(막대 뒷면 {Z_R0:g}), 손잡이 끝 {Z_PIN0 + SK_PIN:g} mm")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(a), int(b)) for t_ in T[1:] for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and named == {H_C, *H_FR}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#cbd5e1", "#475569"), "원판": ("#fdba74", "#9a3412"), "미끄럼쇠": ("#fde047", "#854d0e"), "덮개": ("#facc15", "#713f12"), "막대": ("#93c5fd", "#1e40af")}


def front(th):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    P, sy, beta = state(th)
    mv = lambda g: affinity.translate(g, 0.0, sy)                              # noqa: E731
    return {"원판": affinity.translate(affinity.rotate(circ(RD, n=160).difference(K.turn_hole()), th, origin=(0, 0)), *CC),
            "틀": frame_plan(), "미끄럼쇠": mv(slide_main()), "덮개": mv(cover_plan().difference(K.fit_hole())),
            "막대": affinity.translate(affinity.rotate(rod_plan(), beta, origin=(0, 0)), 0.0, sy)}


def draw_assembly():
    f = K.Fig(1300, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "크랭크를 돌리면 연결 막대는 기울고, 미끄럼쇠 A와 피스톤은 곧은 홈을 따라 위아래로만 움직여요", "s", "start", px=True)
    s = 4.2
    f.at(370, 840, s)
    f.board(cols=("E", "Q"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = 30.0
    g = front(th)
    P, sy, beta = state(th)
    for k in ("원판", "틀", "미끄럼쇠", "덮개", "막대"):
        f.path(g[k], *COL[k], 1.0, 0.92)
    f.skewer_end(*CC, name=H_C)
    for h in H_FR:                                                              # 이웃한 구멍끼리 이름이 가리지 않게 옆에 적음
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + (-8.5 if x < 0 else 8.5), y - 1.2, h, "hn")
    f.skewer_end(*P, name="")
    f.skewer_end(0.0, sy, name="")
    f.arc_arrow(CC[0], CC[1], 30.0, 50, 130)
    f.line(-17.0, sy - 14, -17.0, sy + 14, "arr", True, True)
    f.label(P[0] + 1, P[1] + 1, 44, 172, "손잡이(크랭크 핀)", "start")
    f.label(CC[0] - 18, CC[1] - 8, -46, 142, "크랭크 원판", "end")
    f.label(*pol(30, 90 + beta, (0.0, sy)), 44, 120, "연결 막대", "start")
    f.label(-7.0, sy + 4, -46, 96, "미끄럼쇠 A", "end")
    f.label(SLOT_HW, 111.0, 44, 100, "곧은 세로 홈", "start")
    f.label(3.0, sy - 30, 44, 62, "피스톤 막대", "start")
    f.label(9.0, sy - DP - 3, 44, 40, "피스톤", "start")
    f.label(-BORE_HW, 30.0, -46, 30, "실린더 창", "end")
    # 옆에서 본 앞뒤 차례
    f.text(860, 90, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 9.0
    rows_ = [("크랭크 축", [(-6, 0, "뒤판"), (0, 2, "고리 2"), (Z_D0, Z_D1 - CB_H, "원판"), (Z_D1 - CB_H, Z_D1, "고리 2")], 150),
             ("손잡이 꼬치", [(Z_D0, Z_D1, "원판"), (Z_D1, 14, "고리 4"), (14, 18, "고리 4"), (Z_R0, Z_R1, "막대"), (Z_END - 2, Z_END, "고리 2"), (Z_END, Z_PIN0 + SK_PIN, "손잡이")], 270),
             ("미끄럼쇠 꼬치", [(Z_S0, Z_FL, "날개"), (Z_FL, Z_S1, "몸"), (Z_S1, Z_CV1, "덮개"), (Z_R0, Z_R1, "막대"), (Z_END - 2, Z_END, "고리 2")], 390)]
    for nm, seg, y in rows_:
        f.raw(f'<text x="860" y="{y - 26}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        x0 = 920
        end = max(b for _, b, _ in seg)
        start = -6 if nm == "크랭크 축" else seg[0][0]
        length = {"크랭크 축": (-6, 14), "손잡이 꼬치": (Z_PIN0, Z_PIN0 + SK_PIN), "미끄럼쇠 꼬치": (Z_S0, Z_S0 + SK_SL)}[nm]
        f.raw(f'<rect x="{x0 + length[0] * k:.1f}" y="{y - 3}" width="{(length[1] - length[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            if lab != "손잡이":
                f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 44
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    f.text(860, 470, f"손잡이를 한 바퀴 돌리면 피스톤이 {STROKE:g} mm 올라갔다 내려와요", "s", "start", px=True)
    f.text(860, 495, f"꼬치: {CUT_TXT}", "s", "start", px=True)
    f.text(860, 520, "멈춤 고리: 2 mm 4개, 4 mm 2개", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1200, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (170, 340, 3.4), "slider": (430, 340, 4.2), "cover": (610, 340, 4.2), "crank": (790, 340, 4.2), "rod": (1030, 340, 4.2)}
    more = {"frame": [f"홈 폭 {2 * SLOT_HW:g}, 창 폭 {2 * BORE_HW:g}"], "slider": [f"피스톤 폭 {PW:g}", f"홈 속 몸 폭 {SW:g}"], "cover": ["꼬치 구멍과 네모 구멍", "평평한 쪽이 아래"],
            "crank": [f"핀 구멍은 가운데에서 {R:g}"], "rod": [f"두 구멍 사이 {L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 3.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 660, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개, 4 mm 2개.",
                     "더 살 것은 없어요. 뽑을 부품은 하나씩 다섯 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    P, sy, _ = state(0.0)
    fr, sl, cv, dk, rd = q["틀"], q["미끄럼쇠"], q["덮개"], q["원판"], q["막대"]
    sub = [fr, sl, cv]
    dkh = dk.difference(K.fit_hole(*P))
    steps = [
        dict(cap=T[0], new=[sl], old=[fr]),
        dict(cap=T[1], new=[cv, circ(K.SKEWER_D / 2, (0.0, sy))], old=[fr, sl]),
        dict(cap=T[2], old=sub, sk=H_FR_L),
        dict(cap=T[3], old=sub, sk=H_FR_R, sk_old=H_FR_L),
        dict(cap=T[4], old=sub, sk=[H_C], sk_old=H_FR),
        dict(cap=T[5], new=[dkh], old=sub, sk_old=H_FR),
        dict(cap=T[6], new=[rd], old=sub + [dk], sk_old=H_FR),
        dict(cap=T[7], old=sub + [dk, rd], sk_old=H_FR, spin=[(CC[0], CC[1], 22.0, 40, 140)], arrows=[(-18, sy - 14, -18, sy + 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("F", "P"), rows=(1, 15), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16), steps=[
        dict(text=T[0], add=[pr("frame", S["틀"]), pr("slider", m["미끄럼쇠"])]),
        dict(text=T[1], add=[pr("cover", m["덮개"]), sk_(SK_SL, "미끄럼쇠", m["미끄럼쇠 꼬치"])]),
        dict(text=T[2], add=[sk_(SK_AX, h, S[f"틀 꼬치 {h}"]) for h in H_FR_L]),
        dict(text=T[3], add=[sk_(SK_AX, h, S[f"틀 꼬치 {h}"]) for h in H_FR_R]),
        dict(text=T[4], add=[sk_(SK_AX, H_C, S["축 꼬치"]), rg(2, S["축 뒤 고리"])]),
        dict(text=T[5], add=[sk_(SK_PIN, "손잡이", m["손잡이 꼬치"]), pr("crank", m["크랭크 원판"]), rg(2, S["축 앞 고리"])]),
        dict(text=T[6], add=[rg(4, m["핀 고리 뒤"]), rg(4, m["핀 고리 앞"]), pr("rod", m["연결 막대"]), rg(2, m["핀 앞 고리"]), rg(2, m["미끄럼쇠 앞 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
