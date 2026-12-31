# 333 특수한 평행 운동 — 출력만으로 만들기
# 반지름 막대(고정 축 G1), 빔, 흔들 막대(고정 축 G2)를 핀으로 이은 링크(스콧 러셀 꼴). G1 에서 빔 가운데 B 까지, B 에서 왼쪽 끝 L 까지,
# B 에서 오른쪽 끝 R 까지가 모두 같아서, R 을 옆으로 밀면 L 은 곧은 선을 따라 위아래로 움직인다. 뒤판 C 줄에 꽂은 꼬치 세 개(곧은 자)와 L 의 둥근 눈 사이 틈이 늘 같아 눈에 보인다.
# 원본(src/mm507/models/m333.ts, kit/k333.ts, docs/mm507-sheets/333.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 빔 각 b(도)는 빔이 오른쪽 아래로 기운 각. 모든 자세는 b 하나로 정해진다.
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

NO = 333
NAME = "특수한 평행 운동"
MODEL = "m333"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_G1, H_G2 = "D8", "O2"                                # 고정 축 G1(반지름 막대), G2(흔들 막대)
H_STOP = "O6"                                          # 흔들 막대의 긴 홈을 지나는 멈춤 꼬치
H_RU = ["C13", "C14", "C15"]                           # 곧은 자: 세로 한 줄로 꽂는 꼬치(왼쪽 끝의 둥근 눈이 옆을 스쳐 지남)
G1, G2, ST = K.hole(H_G1), K.hole(H_G2), K.hole(H_STOP)
A = 64.0                                               # G1에서 B, B에서 L, B에서 R (모두 같음)
RK = 60.0                                              # 흔들 막대의 두 핀 사이(B에서 M2도 같음)
B0, B1 = 21.0, 37.0                                    # 빔 각의 양 끝(도)
BM = (B0 + B1) / 2
RHO_STOP = math.dist(G2, ST)                           # G2에서 멈춤 꼬치까지

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_A0, Z_A1 = 2.4, 6.4                                  # 뒤 층: 흔들 막대, 세로 링크
Z_B0, Z_B1 = 6.8, 10.8                                 # 앞 층: 반지름 막대, 아래 링크
Z_C0, Z_C1 = 11.2, 17.2                                # 빔
Z_R0, Z_R1 = 17.6, 21.6                                # 곧은 막대
Z_KN = 45.6                                            # 손잡이(빔 오른쪽 끝) 앞 끝
Z_BOSS = 14.0                                          # 아래 링크의 M2 돌기 앞 끝

# ═════════════════ 모양 치수 ═════════════════
EYE = 7.0                                              # 링크 눈 반지름
LW = 10.0                                              # 링크 폭
BE, BC, BL = 8.0, 10.0, 7.0                            # 빔 오른쪽 끝 눈, 가운데 통, 왼쪽 끝 눈(자 꼬치 옆을 지나는 둥근 눈)의 반지름
KNOB_R = 6.0                                           # 손잡이 기둥 반지름
BOSS_R = 5.0                                           # 흔들 막대의 돌기(아래 링크가 돌거나 간격을 띄움) 반지름
BOSS_HOLE = 2 * BOSS_R + 0.4                           # 그 돌기를 도는 구멍
HUB_R = 7.0                                            # 반지름 막대의 뒤 돌기 반지름
ROD_W, ROD_L, ROD_EYE = 8.0, 80.0, 7.0                  # 곧은 막대 폭, L에서 아래 끝까지, 눈 반지름
SLOT_W = K.SKEWER_D + 0.5                              # 멈춤 홈 폭
CAP_OD = 13.0                                          # G2 앞 마개(넓은 고리) 바깥 지름
RHOG, G9 = 1.24e-3, 9.81e-3                            # PLA 밀도 g/mm3, 1 g 의 무게 N

SK_G, SK_B, SK_R, SK_M, SK_L, SK_S, SK_P = 20, 20, 45, 15, 15, 15, 10      # SK_P: 곧은 자 꼬치
Z0_B = Z0_M = Z0_R = 0.2                               # B, M2, R 핀 꼬치의 뒤 끝
Z0_L = 9.0                                             # L 핀 꼬치의 뒤 끝


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def ang(p, q):
    return math.atan2(q[1] - p[1], q[0] - p[0]) / DEG


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(b):
    """빔 각 b(도) → B, R, L, M2. B 는 원(G1, A)과 원(G2 − A e, RK)의 위쪽 교점"""
    e = (math.cos(b * DEG), -math.sin(b * DEG))
    M2 = (G2[0] - A * e[0], G2[1] - A * e[1])
    dx, dy = M2[0] - G1[0], M2[1] - G1[1]
    d = math.hypot(dx, dy)
    x = (A * A - RK * RK + d * d) / (2 * d)
    h = math.sqrt(A * A - x * x)
    u = (dx / d, dy / d)
    s = [(G1[0] + x * u[0] - h * u[1], G1[1] + x * u[1] + h * u[0]), (G1[0] + x * u[0] + h * u[1], G1[1] + x * u[1] - h * u[0])]
    B = max(s, key=lambda q: q[1])
    R = (B[0] + A * e[0], B[1] + A * e[1])
    L = (B[0] - A * e[0], B[1] - A * e[1])
    return dict(B=B, R=R, L=L, M2=M2, th=ang(G2, R))


BS = [float(v) for v in np.linspace(B0, B1, 87)]
XL = float(np.mean([state(b)["L"][0] for b in BS]))     # 곧은 선(자의 가운데)
DEV = float(np.ptp([state(b)["L"][0] for b in BS]))     # 곧은 선에서 벗어나는 폭
STROKE = state(B1)["L"][1] - state(B0)["L"][1]
LY0, LY1 = state(B0)["L"][1], state(B1)["L"][1]
TH0, TH1 = state(B1)["th"], state(B0)["th"]             # 흔들 막대 각의 양 끝(작은 것, 큰 것은 아래에서 정함)
TH_LO, TH_HI = min(TH0, TH1), max(TH0, TH1)
PHI_STOP = ang(G2, ST)
SLOT_A0, SLOT_A1 = PHI_STOP - TH_HI, PHI_STOP - TH_LO   # 흔들 막대 좌표에서 멈춤 꼬치가 다니는 각
POSES = [float(v) for v in np.linspace(B0, B1, 9)]
ASM = BM


# ═════════════════ 평면 윤곽(저마다의 좌표: 첫 핀이 원점, +x 가 둘째 핀) ═════════════════
def link_plan(length):
    return unary_union([K.stadium((0, 0), (length, 0), LW), circ(EYE), circ(EYE, (length, 0))])


def radius_plan():
    return unary_union([link_plan(A), circ(HUB_R)]).difference(unary_union([K.turn_hole(0, 0), K.turn_hole(A, 0)]))


def plink_plan():
    return link_plan(RK).difference(unary_union([K.turn_hole(0, 0), K.turn_hole(RK, 0)]))


def plow_plan():
    """아래 링크: M2(원점)는 꼬치가 꼭 끼고, G2 끝은 흔들 막대의 돌기를 돎"""
    g = unary_union([link_plan(A), circ(BOSS_HOLE / 2 + 2.8, (A, 0))])
    return g.difference(unary_union([K.fit_hole(0, 0), circ(BOSS_HOLE / 2, (A, 0), 128)]))


def slot_line():
    return LineString([pol(RHO_STOP, a) for a in np.linspace(SLOT_A0, SLOT_A1, 24)])


def rocker_outline():
    return unary_union([K.stadium((0, 0), (RK, 0), 12.0), circ(9.0), circ(8.0, (RK, 0)), slot_line().buffer(SLOT_W / 2 + 3.0, 32)])


def rocker_plan():
    return rocker_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(RK, 0), slot_line().buffer(SLOT_W / 2, 32)]))


def beam_outline():
    """빔(B 가 원점, +x 가 R): 가운데가 두툼한 모양"""
    l, c, r = circ(BL, (-A, 0)), circ(BC), circ(BE, (A, 0))
    return unary_union([unary_union([l, c]).convex_hull, unary_union([c, r]).convex_hull])


def beam_plan():
    return beam_outline().difference(unary_union([K.fit_hole(-A, 0), K.fit_hole(0, 0), K.fit_hole(A, 0)]))


def rod_plan():
    """곧은 막대(L 이 원점, 아래로 늘어짐)"""
    g = unary_union([box(-ROD_W / 2, -ROD_L + ROD_W / 2, ROD_W / 2, 0), circ(ROD_W / 2, (0, -ROD_L + ROD_W / 2)), circ(ROD_EYE)])
    return g.difference(K.turn_hole(0, 0))


def ru_xy():
    return [K.hole(h) for h in H_RU]


# ═════════════════ 입체(저마다의 좌표, z 는 조립 높이) ═════════════════
@lru_cache(None)
def beam_local():
    m = K.prism(beam_outline(), Z_C0, Z_C1) + cyl(KNOB_R, Z_C1 - 0.01, Z_KN, (A, 0), 96)
    for x in (-A, 0.0, A):
        m -= cyl(K.FIT_D / 2, Z_C0 - 1, Z_KN + 1, (x, 0))
    return m


@lru_cache(None)
def radius_local():
    m = K.prism(radius_plan(), Z_B0, Z_B1) + K.prism(circ(HUB_R).difference(K.turn_hole()), Z_A0, Z_B0 + 0.01)
    return m


@lru_cache(None)
def rocker_local():
    m = K.prism(rocker_plan(), Z_A0, Z_A1)
    m += cyl(BOSS_R, Z_A1 - 0.01, Z_B1, (0, 0), 128) + cyl(BOSS_R, Z_A1 - 0.01, Z_B1, (RK, 0), 128)
    return m - cyl(K.TURN_D / 2, -1, 30, (0, 0)) - cyl(K.TURN_D / 2, -1, 30, (RK, 0))


@lru_cache(None)
def plink_local():
    return K.prism(plink_plan(), Z_A0, Z_A1)


@lru_cache(None)
def plow_local():
    return K.prism(plow_plan(), Z_B0, Z_B1) + K.prism(circ(6.0).difference(K.fit_hole()), Z_B1 - 0.01, Z_BOSS)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), Z_R0, Z_R1)


@lru_cache(None)
def cap_local():
    """G2 앞 마개: 아래 링크의 구멍(흔들 막대 돌기를 도는 큰 구멍)보다 넓은 고리"""
    return cyl(CAP_OD / 2, Z_B1 + 0.4, Z_B1 + 2.4, n=96) - cyl(K.FIT_D / 2, 0, 40, n=96)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def put(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0.0))


@lru_cache(None)
def statics():
    holes = [G1, G2, ST, *ru_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "G1 꼬치": sk(G1, -K.BOARD_T, -K.BOARD_T + SK_G), "G1 뒤 고리": ring(G1, 0.0), "G1 앞 고리": ring(G1, Z_B1 + 0.4),
         "G2 꼬치": sk(G2, -K.BOARD_T, -K.BOARD_T + SK_G), "G2 뒤 고리": ring(G2, 0.0), "G2 마개": cap_local().translate((G2[0], G2[1], 0)),
         "멈춤 꼬치": sk(ST, -K.BOARD_T, -K.BOARD_T + SK_S)}
    for h, c in zip(H_RU, ru_xy()):
        d[f"자 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_P)
    return d


def movers(b):
    s = state(b)
    B, R, L, M2 = s["B"], s["R"], s["L"], s["M2"]
    return {"반지름 막대": put(radius_local(), ang(G1, B), G1),
            "빔": put(beam_local(), -b, B),
            "흔들 막대": put(rocker_local(), s["th"], G2),
            "세로 링크": put(plink_local(), ang(B, M2), B),
            "아래 링크": put(plow_local(), ang(M2, G2), M2),
            "곧은 막대": put(rod_local(), 0.0, L),
            "B 핀 꼬치": sk(B, Z0_B, Z0_B + SK_B), "B 뒤 고리": ring(B, 0.0),
            "R 핀 꼬치": sk(R, Z0_R, Z0_R + SK_R), "R 뒤 고리": ring(R, 0.0),
            "M2 핀 꼬치": sk(M2, Z0_M, Z0_M + SK_M), "M2 뒤 고리": ring(M2, 0.0),
            "L 핀 꼬치": sk(L, Z0_L, Z0_L + SK_L), "L 앞 고리": ring(L, Z_R1 + 0.2)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="333-beam.stl", label="빔(오른쪽 끝에 손잡이가 한 몸)", count=1, make=lambda: flat_make(beam_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="333-radius.stl", label="반지름 막대(고정 축 쪽에 돌기)", count=1, make=lambda: flat_make(radius_local().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 돌기가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="333-rocker.stl", label="흔들 막대(긴 홈과 돌기 두 개)", count=1, make=lambda: flat_make(rocker_local()), pose="평평한 뒷면을 바닥에 놓고 두 돌기가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="333-plink.stl", label="세로 링크", count=1, make=lambda: flat_make(plink_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="333-plow.stl", label="아래 링크(한쪽에 돌기)", count=1, make=lambda: flat_make(plow_local()), pose="평평한 뒷면을 바닥에 놓고 돌기가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="333-rod.stl", label="곧은 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="333-cap.stl", label="마개(넓은 고리)", count=1, make=lambda: flat_make(cap_local()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_R, count=1, use="R 핀(손잡이 속)", at=["R 핀"]),
    dict(len=SK_G, count=3, use="고정 축 둘과 B 핀", at=[H_G1, H_G2, "B 핀"]),
    dict(len=SK_M, count=3, use="M2 핀, L 핀, 멈춤 꼬치", at=["M2 핀", "L 핀", H_STOP]),
    dict(len=SK_P, count=len(H_RU), use="곧은 자 꼬치", at=list(H_RU)),
]
RINGS = {2: 7, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="고정 축에서 빔 가운데까지, 가운데에서 빔의 양쪽 끝까지 길이가 모두 같아요. 그래서 오른쪽 끝을 옆으로 밀면 왼쪽 끝은 곧은 선을 따라 위아래로 움직여요. "
              "뒤판에 세로 한 줄로 꽂은 꼬치 옆을 왼쪽 끝이 스치듯 지나가면 곧게 가는 거예요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 곧은 자로 쓸 {SK_P} mm 꼬치 3개를 {', '.join(H_RU)} 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"{SK_G} mm 꼬치 2개를 {H_G1}, {H_G2} 구멍에 뒤판 뒷면과 나란하게 꽂아요. 두 꼬치에 2 mm 멈춤 고리를 1개씩 끼워 뒤판에 닿게 밀어요.",
        f"손에 들고 해요. {SK_M} mm 꼬치 1개를 아래 링크의 돌기 구멍에 뒤에서 꽂아요. 그 꼬치에 세로 링크의 끝을 끼우고 2 mm 멈춤 고리를 끼워요. 아래 링크와 세로 링크가 ㄱ자로 이어져요.",
        f"빔 가운데 구멍에 {SK_G} mm 꼬치 1개를 뒤에서 꽂아요. 빔 뒤로 나온 꼬치에 반지름 막대, 세로 링크의 남은 끝, 2 mm 멈춤 고리를 끼워요. 빔 오른쪽 끝에는 {SK_R} mm 꼬치 1개를 뒤에서 손잡이 속까지 꽂고 흔들 막대와 2 mm 멈춤 고리를 끼워요.",
        f"이어진 링크를 앞에서 두 축에 끼워요. 흔들 막대와 아래 링크는 {H_G2}, 반지름 막대의 돌기는 {H_G1} 축이에요. {H_G1}에는 2 mm 멈춤 고리를, {H_G2}에는 넓은 마개를 끼워요.",
        f"{SK_S} mm 꼬치 1개를 흔들 막대의 긴 홈을 지나 {H_STOP} 구멍에 꽂아요. 흔들 막대가 홈만큼만 움직여요.",
        f"곧은 막대의 위 눈을 빔 왼쪽 끝 앞에 대요. {SK_L} mm 꼬치 1개를 앞에서 꽂고 2 mm 멈춤 고리를 끼워요. 막대는 아래로 늘어져요.",
        "빔 오른쪽 끝의 손잡이를 좌우로 천천히 밀어요. 왼쪽 끝의 둥근 눈과 C 줄 꼬치 사이의 틈이 늘 같은지 봐요.",
    ],
    ask=["손잡이는 옆으로 움직이는데 왼쪽 끝은 왜 위아래로 움직일까요? 길이가 같은 세 막대를 찾아 봐요.",
         "흔들 막대 대신 빔 오른쪽 끝을 둥글게 돌리면 왼쪽 끝은 어떤 길을 갈까요?"],
    simplify=[
        f"모델(책의 기계를 본뜬 3D 설계)의 빔 반쪽 길이 55 mm를 {A:g} mm로 키웠어요. 흔들 막대는 {RK:g} mm예요. 왼쪽 끝이 {STROKE:.0f} mm 오르내리고 곧은 선에서 벗어나는 폭은 {DEV:.2f} mm예요.",
        f"고정 축은 뒤판 구멍 {H_G1}, {H_G2}로 옮겼어요. 모델(G1 높이 60 mm)보다 {G1[1] - 60:.0f} mm 위에 있고, 두 축 사이는 가로 {G2[0] - G1[0]:.0f} mm, 세로 {G1[1] - G2[1]:.0f} mm(모델 93 mm와 44 mm)예요. 빔 왼쪽 위 끝은 뒤판보다 조금 위까지 올라가요.",
        "모델의 안내 부시(둥근 관)는 뺐어요. 링크만으로 곧게 가는 것이 보이게 왼쪽 끝을 아무것도 붙잡지 않아요.",
        "빨간 곧은 선 대신 뒤판 C 줄 구멍 셋에 꼬치를 꽂아 곧은 자로 써요. 왼쪽 끝의 둥근 눈과 꼬치는 앞뒤로 떨어져 있어 닿지 않아요.",
        f"흔들 막대를 뒤 층에 두고, 긴 홈에 멈춤 꼬치를 넣어 움직이는 범위를 정했어요. 빔 각이 {B0:g}도에서 {B1:g}도예요(모델 16.4도에서 33.6도). 덜 눕게 해서 손잡이가 가볍게 움직여요.",
        "모델은 저절로 왔다 갔다 하지만 여기서는 빔 오른쪽 끝에 손잡이를 만들어 손으로 밀어요. 무게 때문에 손을 놓으면 왼쪽 끝이 내려가려고 해요.",
        "곧은 막대는 왼쪽 끝에 매달려 늘어지기만 해요. 판화의 세로 링크 가운데 핀 장식은 넣지 않았어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "첫 층이 옆으로 퍼졌으면 구멍 둘레를 꼭 깎아요. 관절이 뻑뻑하면 멈춤 고리를 조금 뒤로 물려요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHOG


@lru_cache(None)
def weights():
    """몸마다의 무게 N"""
    return {"rad": mass_g(radius_local()) * G9, "beam": mass_g(beam_local()) * G9, "rock": mass_g(rocker_local()) * G9,
            "plink": mass_g(plink_local()) * G9, "plow": mass_g(plow_local()) * G9, "rod": mass_g(rod_local()) * G9 + 0.01}


BODIES = ["rad", "beam", "rock", "plink", "plow"]
JOINTS = [("G1", "rad", None), ("B1", "rad", "beam"), ("B2", "plink", "beam"), ("R", "rock", "beam"), ("G2a", "rock", None), ("G2b", "plow", "rock"), ("M2", "plink", "plow")]


def joint_at(s):
    return {"G1": G1, "B1": s["B"], "B2": s["B"], "R": s["R"], "G2a": G2, "G2b": G2, "M2": s["M2"]}


def omega(b, h=0.05):
    """빔 각 1도에 대한 몸마다의 각속도(라디안 per 도)와 점 B, R, L, M2 의 속도"""
    a, c = state(b - h), state(b + h)
    turn = lambda f: (((f(c) - f(a) + 180) % 360) - 180) * DEG / (2 * h)      # noqa: E731
    w = {"rad": turn(lambda s: ang(G1, s["B"])), "beam": -DEG, "rock": turn(lambda s: s["th"]),
         "plink": turn(lambda s: ang(s["B"], s["M2"])), "plow": turn(lambda s: ang(s["M2"], G2)), None: 0.0}
    v = {k: ((c[k][0] - a[k][0]) / (2 * h), (c[k][1] - a[k][1]) / (2 * h)) for k in ("B", "R", "L", "M2")}
    mid = {"rad": lambda s: ((G1[0] + s["B"][0]) / 2, (G1[1] + s["B"][1]) / 2), "beam": lambda s: s["B"], "rock": lambda s: ((G2[0] + s["R"][0]) / 2, (G2[1] + s["R"][1]) / 2),
           "plink": lambda s: ((s["B"][0] + s["M2"][0]) / 2, (s["B"][1] + s["M2"][1]) / 2), "plow": lambda s: ((s["M2"][0] + G2[0]) / 2, (s["M2"][1] + G2[1]) / 2)}
    for k, f in mid.items():
        v["mid_" + k] = ((f(c)[0] - f(a)[0]) / (2 * h), (f(c)[1] - f(a)[1]) / (2 * h))
        v["pos_" + k] = f(state(b))
    return w, v


def solve(s, v, d, extra, weigh=True):
    """손이 R 에 방향 d 로 H, L 에 아래로 extra N(weigh 가 거짓이면 무게 없이): (H, 관절마다의 힘). 몸 다섯의 평형 15식, 모르는 것 15"""
    W, n = weights(), 2 * len(JOINTS) + 1
    if not weigh:
        W = {k: 0.0 for k in W}
    M, q = np.zeros((15, n)), np.zeros(15)
    P = joint_at(s)

    def add(i, col, F, p):
        k = 3 * BODIES.index(i)
        M[k:k + 3, col] += (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

    def load(i, F, p):
        k = 3 * BODIES.index(i)
        q[k:k + 3] -= (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)
    for j, (nm, a, c) in enumerate(JOINTS):
        for ax, F in enumerate(((1, 0), (0, 1))):
            add(a, 2 * j + ax, F, P[nm])
            if c:
                add(c, 2 * j + ax, (-F[0], -F[1]), P[nm])
    add("beam", n - 1, d, s["R"])
    for i in BODIES:
        load(i, (0, -W[i]), v["pos_" + i])
    load("beam", (0, -(W["rod"] + extra)), s["L"])
    x = np.linalg.solve(M, q)
    return float(x[-1]), {nm: math.hypot(x[2 * j], x[2 * j + 1]) for j, (nm, _, _) in enumerate(JOINTS)}


JOINT_K = 3.0                                          # 핀이 앞뒤로 어긋난 비틀림까지 쳐서 관절 마찰을 3배로 봄
R_TURN = {"G1": K.TURN_D / 2, "B1": K.TURN_D / 2, "B2": K.TURN_D / 2, "R": K.TURN_D / 2, "G2a": K.TURN_D / 2, "G2b": BOSS_HOLE / 2, "M2": K.TURN_D / 2}


def friction(w, F, mu):
    return sum(mu * JOINT_K * F[nm] * R_TURN[nm] * abs(w[a] - w[c]) for nm, a, c in JOINTS)


def hand_need(mu, slant, extra=1.0):
    """손잡이를 좌우로 미는 힘 N(양쪽 방향, 비스듬한 두 쪽, 빔 각 모두에서 가장 센 값). 관절 힘 = 무게와 짐의 몫 + 손 힘이 더 커진 만큼의 몫"""
    worst = 0.0
    for b in np.linspace(B0, B1, 36):
        s = state(float(b))
        w, v = omega(float(b))
        for way in (1.0, -1.0):                        # +1: 빔 각이 커짐(왼쪽 끝이 올라감)
            vr = (way * v["R"][0], way * v["R"][1])
            for sg in ((1.0, -1.0) if slant else (1.0,)):
                d = (math.copysign(math.cos(slant * DEG), vr[0]), sg * math.sin(slant * DEG))
                power = d[0] * vr[0] + d[1] * vr[1]
                H0, F0 = solve(s, v, d, extra)
                _, F1 = solve(s, v, d, power / abs(v["L"][1]), weigh=False)        # 손 1 N 의 몫
                grav = sum(weights()[i] * way * v["mid_" + i][1] for i in BODIES) + (weights()["rod"] + extra) * way * v["L"][1]
                need = max(grav, 0.0) / power
                for _ in range(20):
                    F = {k: F0[k] + max(need - H0 * 1.0, 0.0) * F1[k] for k in F0}
                    new = (max(grav, 0.0) + friction(w, F, mu)) / power
                    if new > 100:
                        return math.inf
                    need = new
                worst = max(worst, need)
    return worst


def mu_lock():
    """손 힘 1 N 과 그것에 맞서는 왼쪽 끝의 짐만 있을 때 잠기기 시작하는 마찰 계수(가장 작은 자세)"""
    worst = 99.0
    for b in np.linspace(B0, B1, 36):
        s = state(float(b))
        w, v = omega(float(b))
        for slant in (0.0, 15.0, -15.0):
            d = (math.copysign(math.cos(slant * DEG), v["R"][0]), math.sin(slant * DEG))
            power = abs(d[0] * v["R"][0] + d[1] * v["R"][1])
            _, F = solve(s, v, d, power / abs(v["L"][1]), weigh=False)        # 손 1 N 과 비기는 짐만
            worst = min(worst, power / max(friction(w, F, 1.0), 1e-9))
    return worst


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)                # noqa: E731
    out = [("손잡이 기둥 밑동(10 뉴턴으로 밀 때, 속 꼬치는 안 셈)", 10.0 * (Z_KN - 7.0 - Z_C1) / tube(2 * KNOB_R, K.FIT_D), X.LIM_X),
           ("B 핀(세로 링크를 50 뉴턴으로 누를 때)", X.skewer(H, Z_C0 - (Z_A0 + Z_A1) / 2, d, "외팔"), X.LIM_SK),
           ("R 핀(흔들 막대를 50 뉴턴으로 누를 때, 돌기 가운데까지)", X.skewer(H, Z_C0 - (Z_A0 + Z_B1) / 2, d, "외팔"), X.LIM_SK),
           ("M2 핀(세로 링크를 50 뉴턴)", X.skewer(H, Z_B0 - (Z_A0 + Z_A1) / 2, d, "외팔"), X.LIM_SK),
           ("L 핀(곧은 막대를 50 뉴턴)", X.skewer(H, (Z_R0 + Z_R1) / 2 - Z_C1, d, "외팔"), X.LIM_SK),
           ("G1 축(반지름 막대를 50 뉴턴, 돌기 가운데까지)", X.skewer(H, (Z_A0 + Z_B1) / 2, d, "외팔"), X.LIM_SK),
           ("G2 축(흔들 막대나 아래 링크를 50 뉴턴, 돌기 가운데까지)", X.skewer(H, (Z_A0 + Z_B1) / 2, d, "외팔"), X.LIM_SK),
           ("멈춤 꼬치(손잡이를 50 뉴턴으로 밀어 홈 끝이 닿을 때)", X.skewer(H * RK / RHO_STOP, (Z_A0 + Z_A1) / 2, d, "외팔"), X.LIM_SK)]
    for nm, ln, t in (("반지름 막대", A, Z_B1 - Z_B0), ("세로 링크", RK, Z_A1 - Z_A0), ("아래 링크", A, Z_B1 - Z_B0), ("흔들 막대", RK, Z_A1 - Z_A0)):
        w = 12.0 if nm == "흔들 막대" else LW
        out.append((f"{nm} 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * ln / 4 / (w * t ** 2 / 6), X.LIM_P))
    out.append(("링크 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * EYE - K.TURN_D) * (Z_A1 - Z_A0)), X.LIM_P))
    bw = (Z_C1 - Z_C0) * ((2 * BC) ** 3 - K.FIT_D ** 3) / (6 * 2 * BC)     # 빔 가운데(핀 구멍을 뺀 단면)의 판 안 굽힘
    out.append(("빔 가운데 핀 구멍 자리(왼쪽 끝을 10 뉴턴으로 내리누를 때)", X.KT_HOLE * 10.0 * A / bw, X.LIM_P))
    out.append(("곧은 막대 눈 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * ROD_EYE - K.TURN_D) * (Z_R1 - Z_R0)), X.LIM_P))
    return out


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    out = {"반지름 막대": ("rad", fat(radius_plan()), Z_B1),
           "빔": ("beam", fat(beam_plan()), Z_C1),
           "손잡이": ("beam", fat(circ(KNOB_R, (A, 0))), Z_KN),
           "흔들 막대": ("rock", fat(rocker_plan()), Z_A1),
           "세로 링크": ("plink", fat(plink_plan()), Z_A1),
           "아래 링크": ("plow", fat(plow_plan()), Z_B1),
           "곧은 막대": ("rod", fat(rod_plan()), Z_R1),
           "L 앞 고리": ("rod", fat(circ(K.RING_OD / 2)), Z_R1 + 2.2),
           "자 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in ru_xy()])), -K.BOARD_T + SK_P),
           "G1 고리": ("fix", fat(circ(K.RING_OD / 2, G1)), Z_B1 + 2.4),
           "G2 마개": ("fix", fat(circ(CAP_OD / 2, G2)), Z_B1 + 2.4),
           "멈춤 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, ST)), -K.BOARD_T + SK_S),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    return out


def pinch_skip():
    pin = "핀으로 이어진 관절"
    out = {frozenset(p): pin for p in (("반지름 막대", "빔"), ("반지름 막대", "세로 링크"), ("세로 링크", "빔"), ("세로 링크", "아래 링크"), ("흔들 막대", "빔"),
                                       ("흔들 막대", "아래 링크"), ("빔", "곧은 막대"), ("빔", "L 앞 고리"), ("흔들 막대", "멈춤 꼬치"),
                                       ("반지름 막대", "G1 고리"), ("흔들 막대", "G2 마개"), ("아래 링크", "G2 마개"))}
    return out


def pose_of(b):
    s = state(b)
    return {"rad": (ang(G1, s["B"]), G1), "beam": (-b, s["B"]), "rock": (s["th"], G2), "plink": (ang(s["B"], s["M2"]), s["B"]),
            "plow": (ang(s["M2"], G2), s["M2"]), "rod": (0.0, s["L"])}


def solids_for_finger(path, b, e):
    S = statics()
    return [*S.values(), *movers(min(max(b, B0), B1)).values()]


@lru_cache(None)
def nip():
    path = X.Path("손잡이를 끝에서 끝까지 밂", lambda t, e: pose_of(t), B0, B1, "swing", hand=[("beam", (A, 0.0))], same="핀 사이 길이로만 정해지고 뽑기 오차에 안 바뀜")
    why = "관절 놀음은 0.4 mm 아래라 윤곽 오차 0.3 mm 와 비슷함"
    return X.Pinch(pinch_bodies, [path], skip=pinch_skip(), no_play={k: why for k in ("rad", "beam", "rock", "plink", "plow", "rod")}, rules=True, confirm=X.no_finger(solids_for_finger))


# ═════════════════ 검사 ═════════════════
def seen():
    def end_(b):
        L = state(b)["L"]
        return [np.array([*pol(r, a, L), Z_R1 + 2.25]) for r in (3.4, 4.5) for a in range(0, 360, 30)]

    def rod_(b):
        L = state(b)["L"]
        return [np.array([L[0] + x, y, Z_R1 + 0.05]) for x in (-2.5, 0.0, 2.5) for y in np.arange(L[1] - ROD_L + 6, L[1] - 10, 6.0)]

    def ruler_(b):
        return [np.array([*pol(r, a, c), -K.BOARD_T + SK_P + 0.05]) for c in ru_xy() for r in (0.8, 1.8) for a in range(0, 360, 45)]

    def links_(b):
        s = state(b)
        out = []
        for p, q, z in ((G1, s["B"], Z_B1), (s["B"], s["L"], Z_C1), (s["B"], s["R"], Z_C1)):
            out += [np.array([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, z + 0.05]) for u in np.linspace(0.2, 0.8, 9)]
        return out

    def solids(b):
        return [m for k, m in {**statics(), **movers(b)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((-0.1, 1.45, 5.7), (-0.1, 1.45, 0.0), (-12.0, 108.0, 10.0), 50.0)
    return X.seen({"왼쪽 끝 L": end_, "곧은 막대": rod_, "곧은 자 꼬치": ruler_, "길이가 같은 세 막대": links_}, solids, POSES, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes = [H_G1, H_G2, H_STOP, *H_RU]
    rows.add("자리: 축과 꼬치가 모두 뒤판 구멍 위, 움직이는 것이 뒤판 위 끝과 바닥판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and LY1 + BL <= K.BOARD_Y[1] + 3 and G2[1] - 9.0 > K.BASE_TOP,
             f"고정 축 {H_G1}, {H_G2}, 멈춤 {H_STOP}, 곧은 자 {', '.join(H_RU)}. 빔 위 끝 {LY1 + BL:.1f}(빔은 뒤판 앞에 떠 있어 조금 넘어도 됨)(뒤판 위 끝 {K.BOARD_Y[1]:g}), 흔들 막대 아래 끝 {G2[1] - 9:g}(바닥판 윗면 {K.BASE_TOP:g})")
    st = [state(b) for b in BS]
    lens = max(max(abs(math.dist(G1, s["B"]) - A), abs(math.dist(s["B"], s["L"]) - A), abs(math.dist(s["B"], s["R"]) - A), abs(math.dist(G2, s["R"]) - RK),
                   abs(math.dist(s["B"], s["M2"]) - RK), abs(math.dist(s["M2"], G2) - A)) for s in st)
    rx, ry = np.ptp([s["R"][0] for s in st]), np.ptp([s["R"][1] for s in st])
    ly = np.ptp([s["L"][1] for s in st])
    rows.add("요점: 길이가 같은 세 변(고정 축에서 B, B에서 L, B에서 R)과 평행 사변형이 모든 자세에서 그대로", lens < 1e-6, f"길이 어긋남 최대 {lens:.1e} mm, {len(st)}자세. 세 변 {A:g} mm, 흔들 막대와 세로 링크 {RK:g} mm")
    rows.add("요점: 오른쪽 끝은 옆으로, 왼쪽 끝은 곧은 선을 따라 위아래로(벗어난 폭 0.5 mm 아래, 흔들 막대 길이를 고른 결과)", DEV < 0.5 and ly >= 30 and rx >= 15 and ry < 0.2 * rx,
             f"왼쪽 끝 위아래 {ly:.1f} mm, 좌우 {DEV:.2f} mm. 오른쪽 끝 좌우 {rx:.1f} mm, 위아래 {ry:.1f} mm. 반지름 막대 위의 점은 원을 그림")
    cx = ru_xy()[0][0]
    gaps = [s["L"][0] - cx - BL - K.SKEWER_D / 2 for s in st]
    ys = [c[1] for c in ru_xy()]
    rows.add("요점: 왼쪽 끝의 둥근 눈과 C 줄 꼬치 사이 틈이 모든 자세에서 거의 같음(0.2에서 1 mm), 눈이 지나는 높이를 꼬치가 덮음, 막대는 바닥에 안 닿음",
             min(gaps) >= 0.2 and max(gaps) <= 1.0 and np.ptp(gaps) < 0.5 and min(ys) <= LY0 + 6 and max(ys) >= LY1 - 7 and LY0 - ROD_L >= K.BASE_TOP + 10,
             f"틈 {min(gaps):.2f}에서 {max(gaps):.2f} mm(꼬치는 눈보다 {Z_C0 - (-K.BOARD_T + SK_P):g} mm 뒤). 눈 가운데 높이 {LY0:.1f}에서 {LY1:.1f}, 꼬치 {min(ys):g}에서 {max(ys):g}. 막대 아래 끝 {LY0 - ROD_L:.1f}에서 {LY1 - ROD_L:.1f}")
    # 멈춤
    S0 = statics()
    stop_hit = lambda b: X.hit(put(rocker_local(), state(b)["th"], G2), S0["멈춤 꼬치"])      # noqa: E731
    rows.add("요점: 긴 홈과 멈춤 꼬치가 움직이는 범위를 정함(양 끝에서 0.8도 안에 막힘, 안에서는 안 닿음)", max(stop_hit(b) for b in POSES) <= X.TOL_V and stop_hit(B0 - 0.8) > 0.1 and stop_hit(B1 + 0.8) > 0.1,
             f"빔 각 {B0:g}에서 {B1:g}도, 흔들 막대 각 {TH_LO:.1f}에서 {TH_HI:.1f}도, 홈은 G2에서 {RHO_STOP:g} mm")
    knob_r = KNOB_R
    P_list = [float(v) for v in np.linspace(B0, B1, 7)]

    def others(b):
        m = movers(b)
        return {**{k: v for k, v in S0.items() if k != "바닥판"}, **{k: v for k, v in m.items() if k not in ("빔", "R 핀 꼬치")}, "빔 판": m["빔"] - cyl(KNOB_R + 0.5, Z_C1, 60, state(b)["R"])}
    fg = min(X.finger_gap(state(b)["R"], knob_r, Z_KN, others(b)) for b in P_list)
    rows.add("손잡이가 맨 앞에 있고 쥔 손가락이 다른 것과 떨어짐(7자세), 손잡이에서 고정 축까지 18 mm 넘음", fg[0] >= X.FING_NEED and Z_KN > Z_R1 + 2.2 + 10 and RK >= 18,
             f"가장 가까운 거리 {fg[0]:.1f} mm({fg[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}. 손잡이는 다른 것보다 {Z_KN - Z_R1 - 2.2:.1f} mm 앞")
    ml = mu_lock()
    rows.add("안 잠김: 관절 마찰을 3배로 보아도 잠기기 시작하는 마찰 계수가 0.847 넘음", ml >= X.LOCK_NEED, f"잠기기 시작하는 마찰 계수 {ml:.2f}(손 방향 15도 비스듬히까지, 빔 각 36자세)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 좌우로 밀기": need}))
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4)])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 링크끼리, 링크와 자 꼬치, 막대와 고리, 바닥판")
    rows.stress(stress_rows(), note="손으로 미는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")
    v, who, n = X.overlap(statics(), movers, POSES + [float(v) for v in np.linspace(B0, B1, 23)])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"반지름 막대 앞": X.first_stop(m["반지름 막대"], [S["G1 앞 고리"]], f), "반지름 막대 뒤": X.first_stop(m["반지름 막대"], [S["G1 뒤 고리"]], b_),
            "흔들 막대 앞": X.first_stop(m["흔들 막대"], [m["아래 링크"], m["빔"]], f), "흔들 막대 뒤": X.first_stop(m["흔들 막대"], [S["G2 뒤 고리"], m["R 뒤 고리"]], b_),
            "아래 링크 앞": X.first_stop(m["아래 링크"], [S["G2 마개"]], f), "아래 링크 뒤": X.first_stop(m["아래 링크"], [m["흔들 막대"], m["세로 링크"]], b_),
            "빔 앞(R 핀 고리가 흔들 막대에)": X.first_stop(m["R 뒤 고리"], [m["흔들 막대"]], f), "빔 뒤": X.first_stop(m["빔"], [m["흔들 막대"], m["반지름 막대"]], b_),
            "세로 링크 뒤": X.first_stop(m["세로 링크"], [m["B 뒤 고리"], m["M2 뒤 고리"]], b_), "세로 링크 앞": X.first_stop(m["세로 링크"], [m["반지름 막대"], m["아래 링크"]], f),
            "곧은 막대 앞": X.first_stop(m["곧은 막대"], [m["L 앞 고리"]], f), "곧은 막대 뒤": X.first_stop(m["곧은 막대"], [m["빔"]], b_)}
    rows.add("안 빠짐: 모양이 앞뒤를 모두 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 0.8 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    # 조립
    z, back = (0, 0, 1), (0, 0, -1)
    hand1 = X.assembly([m["아래 링크"]], [("M2 꼬치", m["M2 핀 꼬치"], back, 25), ("세로 링크", m["세로 링크"], back, 25), ("M2 뒤 고리", m["M2 뒤 고리"], back, 25)])
    link = m["아래 링크"] + m["M2 핀 꼬치"] + m["M2 뒤 고리"]
    hand2 = X.assembly([m["빔"]], [("B 꼬치", m["B 핀 꼬치"], back, 30), ("반지름 막대", m["반지름 막대"], back, 30), ("세로 링크와 아래 링크", m["세로 링크"] + link, back, 30),
                                  ("B 뒤 고리", m["B 뒤 고리"], back, 30), ("R 꼬치", m["R 핀 꼬치"], back, 45), ("흔들 막대", m["흔들 막대"], back, 30), ("R 뒤 고리", m["R 뒤 고리"], back, 30)])
    unit = m["빔"]
    for k in ("B 핀 꼬치", "반지름 막대", "세로 링크", "아래 링크", "M2 핀 꼬치", "M2 뒤 고리", "B 뒤 고리", "R 핀 꼬치", "흔들 막대", "R 뒤 고리"):
        unit += m[k]
    todo = [*((f"자 꼬치 {h}", S[f"자 꼬치 {h}"], z, 30) for h in H_RU),
            ("G1 꼬치", S["G1 꼬치"], z, 30), ("G1 뒤 고리", S["G1 뒤 고리"], z, 30), ("G2 꼬치", S["G2 꼬치"], z, 30), ("G2 뒤 고리", S["G2 뒤 고리"], z, 30),
            ("이어 놓은 링크", unit, z, 45), ("G1 앞 고리", S["G1 앞 고리"], z, 30), ("G2 마개", S["G2 마개"], z, 30), ("멈춤 꼬치", S["멈춤 꼬치"], z, 30),
            ("곧은 막대", m["곧은 막대"], z, 30), ("L 꼬치", m["L 핀 꼬치"], z, 30), ("L 앞 고리", m["L 앞 고리"], z, 30)]
    od = hand1 + hand2 + X.assembly([S["뒤판"], S["바닥판"]], todo)
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(손에 들고 잇는 순서와 뒤판에 거는 순서)", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"손잡이": Z_KN, "L 핀": Z0_L + SK_L, "고정 축": SK_G - K.BOARD_T, "곧은 자": SK_P - K.BOARD_T}
    cover = (Z0_B + SK_B >= Z_C0 + 4 and Z0_R + SK_R <= Z_KN + 0.01 and Z0_B + SK_B >= Z_C1 and Z0_R + SK_R >= Z_C1 and Z0_M + SK_M >= Z_B1 + 2 and Z0_L <= Z_C1 - 6
             and Z0_L + SK_L >= Z_R1 + 2 and SK_G - K.BOARD_T >= Z_B1 + 2.4 and Z0_R + SK_R >= Z_C1 + 10 and SK_S - K.BOARD_T >= Z_A1 + 2 and max(Z0_B, Z0_M, Z0_R) <= 0.5)
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 60 mm 이내, 고리와 부품에 끝까지 걸림", all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(proud.values()) <= 60 and cover,
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v:g} mm" for k, v in proud.items()))
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used = [(int(a_), int(b)) for t_ in [T[0].split("다듬어요.")[1], *T[1:]] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"흔들": ("#bfdbfe", "#1e40af"), "세로": ("#fde68a", "#92400e"), "반지름": ("#93c5fd", "#1e3a8a"),
       "아래": ("#fcd34d", "#854d0e"), "빔": ("#fdba74", "#9a3412"), "막대": ("#cbd5e1", "#334155")}


def front(b):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    s = state(b)
    B, R, L, M2 = s["B"], s["R"], s["L"], s["M2"]
    pl = lambda g, a, c: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)       # noqa: E731
    return {"흔들": pl(rocker_plan(), s["th"], G2), "세로": pl(plink_plan(), ang(B, M2), B), "반지름": pl(radius_plan(), ang(G1, B), G1),
            "아래": pl(plow_plan(), ang(M2, G2), M2), "빔": pl(beam_plan(), -b, B), "막대": pl(rod_plan(), 0, L)}


ORDER = ("흔들", "세로", "반지름", "아래", "빔", "막대")


def draw_assembly():
    f = K.Fig(1300, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "오른쪽 끝(손잡이)을 옆으로 밀면, 왼쪽 끝은 C 줄 꼬치를 따라 위아래로만 움직여요. 흐린 모양은 양 끝 자세예요", "s", "start", px=True)
    s_ = 4.6
    f.at(590, 880, s_)
    f.board(cols=("A", "R"), rows=(1, 15))
    f.path(box(-108, 0, 80, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for b, op in ((B0, 0.22), (B1, 0.22), (BM, 0.95)):
        g = front(b)
        for k in ORDER:
            f.path(g[k], *COL[k], 1.0, op)
    st = state(BM)
    for p, nm, dx, dy in ((G1, H_G1, 0, -9), (G2, H_G2, 10, -2), (ST, H_STOP, 11, -1)):
        f.skewer_end(*p, name="")
        f.text(p[0] + dx, p[1] + dy, nm, "hn")
    for h in H_RU:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x - 9, y - 1.2, h, "hn")
    for k in ("B", "L", "M2", "R"):
        f.skewer_end(*st[k], name="")
    B, R, L, M2 = st["B"], st["R"], st["L"], st["M2"]
    f.text(B[0], B[1] + 12, "B", "t")
    f.text(L[0] + 12, L[1] + 3, "L", "t")
    f.text(R[0], R[1] + 11, "R", "t")
    f.line(R[0] - 12, R[1] - 13, R[0] + 12, R[1] - 13, "arr", True, True)
    f.line(XL - 22, LY0, XL - 22, LY1, "arr", True, True)
    f.label(R[0] + 4, R[1] + 3, 62, 130, "손잡이(빔 오른쪽 끝)", "start")
    f.label((B[0] + R[0]) / 2, (B[1] + R[1]) / 2 + 4, 56, 138, "빔", "start")
    f.label((G1[0] + B[0]) / 2, (G1[1] + B[1]) / 2, -52, 76, "반지름 막대", "start")
    f.label((G2[0] + R[0]) / 2 + 6, (G2[1] + R[1]) / 2 - 8, 70, 22, "흔들 막대(긴 홈)", "start")
    f.label((M2[0] + G2[0]) / 2, (M2[1] + G2[1]) / 2, -35, 22, "아래 링크", "end")
    f.label((B[0] + M2[0]) / 2, (B[1] + M2[1]) / 2, 14, 100, "세로 링크", "start")
    f.label(ru_xy()[0][0], ru_xy()[0][1] - 2, -44, 166, "곧은 자(꼬치 셋)", "start")
    f.label(XL, LY0 - ROD_L + 12, -52, 46, "곧은 막대", "start")
    f.text(1070, 100, f"왼쪽 끝이 오르내리는 길이 {STROKE:.0f} mm", "s", "start", px=True)
    f.text(1070, 120, f"좌우로 벗어나는 폭 {DEV:.2f} mm", "s", "start", px=True)
    f.text(1070, 150, f"고정 축에서 B = B에서 L", "s", "start", px=True)
    f.text(1070, 168, f"= B에서 R = {A:g} mm", "s", "start", px=True)
    f.text(1070, 200, "꼬치: " + f"{SK_R} mm 1개", "s", "start", px=True)
    f.text(1070, 218, f"{SK_G} mm 3개, {SK_M} mm 3개", "s", "start", px=True)
    f.text(1070, 236, f"{SK_P} mm 3개", "s", "start", px=True)
    f.text(1070, 254, "멈춤 고리: 2 mm 7개", "s", "start", px=True)
    # 앞뒤 차례
    f.text(1000, 330, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 4.5
    rows_ = [("G1 축", (-6, -6 + SK_G), [(0, 2, "고리"), (Z_A0, Z_B0, "돌기"), (Z_B0, Z_B1, "반지름"), (Z_B1 + 0.4, Z_B1 + 2.4, "고리")], 380),
             ("G2 축", (-6, -6 + SK_G), [(0, 2, "고리"), (Z_A0, Z_A1, "흔들"), (Z_B0, Z_B1, "아래 링크"), (Z_B1 + 0.4, Z_B1 + 2.4, "고리")], 470),
             ("B 핀", (Z0_B, Z0_B + SK_B), [(0, 2, "고리"), (Z_A0, Z_A1, "세로"), (Z_B0, Z_B1, "반지름"), (Z_C0, Z_C1, "빔")], 560),
             ("R 핀", (Z0_R, Z0_R + SK_R), [(0, 2, "고리"), (Z_A0, Z_B1, "흔들+돌기"), (Z_C0, Z_C1, "빔"), (Z_C1, Z_KN, "손잡이")], 650),
             ("L 핀", (Z0_L, Z0_L + SK_L), [(Z_C0, Z_C1, "빔"), (Z_R0, Z_R1, "막대"), (Z_R1, Z_R1 + 2, "고리")], 740)]
    for nm, ln, seg, y in rows_:
        f.raw(f'<text x="1000" y="{y - 22}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        x0 = 1062
        f.raw(f'<rect x="{x0 + ln[0] * k:.1f}" y="{y - 3}" width="{(ln[1] - ln[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 13}" width="{(b - a) * k:.1f}" height="26" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 27 if i % 2 == 0 else y + 40
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"beam": (330, 160, 3.6), "radius": (850, 160, 3.6), "rocker": (220, 420, 3.6), "plink": (560, 420, 3.6),
          "plow": (900, 420, 3.6), "rod": (420, 640, 3.6), "cap": (850, 640, 5.0)}
    more = {"beam": [f"핀 사이 {A:g}와 {A:g}", f"손잡이 지름 {2 * KNOB_R:g}"], "radius": [f"핀 사이 {A:g}"], "rocker": [f"핀 사이 {RK:g}", "가운데 긴 홈"],
            "plink": [f"핀 사이 {RK:g}"], "plow": [f"핀 사이 {A:g}"], "rod": [f"눈에서 아래 끝 {ROD_L:g}"], "cap": [f"안 구멍 {K.FIT_D:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        if k == "rod":
            m = m.rotate((0, 0, 90))
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 3.6):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 38 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 850, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 7개.",
                     "더 살 것은 없어요. 뽑을 부품은 하나씩 일곱 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s = state(ASM)
    mv = lambda g, d: affinity.translate(g, *d)                                  # noqa: E731
    hand_a = unary_union([q["세로"], q["아래"]])
    link = [q["흔들"], q["세로"], q["반지름"], q["아래"], q["빔"]]
    steps = [
        dict(cap=T[0], sk=H_RU),
        dict(cap=T[1], sk=[H_G1, H_G2], sk_old=H_RU),
        dict(cap=T[2], new=[mv(hand_a, (0, 0))], sk_old=[*H_RU, H_G1, H_G2]),
        dict(cap=T[3], new=[q["빔"], q["반지름"], q["흔들"]], old=[hand_a], sk_old=[*H_RU, H_G1, H_G2]),
        dict(cap=T[4], old=[*link], sk_old=[*H_RU, H_G1, H_G2]),
        dict(cap=T[5], old=[*link], sk=[H_STOP], sk_old=[*H_RU, H_G1, H_G2]),
        dict(cap=T[6], new=[q["막대"]], old=[*link], sk_old=[*H_RU, H_G1, H_G2, H_STOP]),
        dict(cap=T[7], old=[*link, q["막대"]], sk_old=[*H_RU, H_G1, H_G2, H_STOP],
             arrows=[(s["R"][0] - 14, s["R"][1] - 14, s["R"][0] + 14, s["R"][1] - 14), (XL - 18, LY0, XL - 18, LY1)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "R"), rows=(1, 15), per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품(또는 손에 든 것), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=28, el=18), steps=[
        dict(text=T[0], add=[sk_(SK_P, h, S[f"자 꼬치 {h}"]) for h in H_RU]),
        dict(text=T[1], add=[sk_(SK_G, H_G1, S["G1 꼬치"]), sk_(SK_G, H_G2, S["G2 꼬치"]), rg(S["G1 뒤 고리"]), rg(S["G2 뒤 고리"])]),
        dict(text=T[2], add=[pr("plow", m["아래 링크"]), sk_(SK_M, "M2 핀", m["M2 핀 꼬치"]), pr("plink", m["세로 링크"]), rg(m["M2 뒤 고리"])]),
        dict(text=T[3], add=[pr("beam", m["빔"]), sk_(SK_G, "B 핀", m["B 핀 꼬치"]), pr("radius", m["반지름 막대"]), rg(m["B 뒤 고리"]),
                             sk_(SK_R, "R 핀", m["R 핀 꼬치"]), pr("rocker", m["흔들 막대"]), rg(m["R 뒤 고리"])]),
        dict(text=T[4], add=[rg(S["G1 앞 고리"]), pr("cap", S["G2 마개"])]),
        dict(text=T[5], add=[sk_(SK_S, H_STOP, S["멈춤 꼬치"])]),
        dict(text=T[6], add=[pr("rod", m["곧은 막대"]), sk_(SK_L, "L 핀", m["L 핀 꼬치"]), rg(m["L 앞 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
