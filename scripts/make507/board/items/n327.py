# 327 롤러 안내 평행 운동 — 출력만으로 만들기
# 크랭크 원판이 돌면 연결 막대가 좌우로 기울지만, 십자머리에 달린 롤러 둘이 틀의 곧은 안내 면 A, A 사이를 굴러 십자머리와 피스톤 막대는 곧게만 오르내린다.
# 326(미끄럼 안내)과 같은 크랭크, 연결 막대를 쓰고 미끄럼쇠를 롤러 달린 십자머리로 바꾼 것. 틀은 위가 열린 U 모양이고 위쪽에 짧은 안내 면 A 둘. 원본(src/mm507/models/m327.ts, kit/k327.ts, docs/mm507-sheets/327.md)과 다르게 한 것은 GUIDE.simplify.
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

NO = 327
NAME = "롤러 안내 평행 운동"
MODEL = "m327"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K14"                                            # 크랭크 축
H_FR = ["F1", "F2", "F3", "F7", "F8", "G8", "P1", "P2", "P3", "P7", "P8", "O8"]   # 틀 다리(왼쪽 여섯, 오른쪽 여섯)
CC = K.hole(H_C)
R = 18.0                                               # 크랭크 반지름(손잡이가 핀에 서므로 18 이상)
L = 60.0                                               # 연결 막대의 두 핀 사이
RD = 26.0                                              # 크랭크 원판 반지름

# 롤러(제 핀이 원점)
RR = 8.0                                               # 굴러가는 둥근 면의 반지름
RF = 10.0                                              # 앞 테(턱)의 반지름
AX = 16.0                                              # 가운데 핀에서 롤러 핀까지
RG = 0.3                                               # 롤러와 안내 면 사이 틈(한쪽)
MARK = (7.9, 11.0, 3.0)                                # 앞 테 가장자리의 파인 자리(안쪽 반지름, 바깥 반지름, 폭): 구르는 것이 보이게

# 십자머리(가운데 핀이 원점)
BW = 28.0                                              # 뒤 가로 막대의 반폭
BH = 8.0                                               # 뒤 가로 막대의 반높이
EAR_X, EAR_LO, EAR_HI = 16.0, 30.0, 21.0               # 양 끝 귀의 안쪽 끝, 핀에서 아래 끝과 위 끝까지
SW = 10.0                                              # 가운데 통(앞으로 솟은 곳)의 폭
NW = 10.0                                              # 목(롤러 사이로 내려가 피스톤에 이어지는 곳)의 폭
PH = 6.0                                               # 피스톤 높이
DP = 39.0                                              # 핀에서 피스톤 윗면까지
GROOVE = (3.0, 1.2, 0.8)                               # 피스톤 고리 홈의 아래 끝에서의 높이, 폭, 깊이
PHW = 10.0                                             # 피스톤 반폭(좁아서 틀에 안 닿음: 안내는 롤러가 함)
RIB_G, RIB_W = 0.4, 4.0                                # 뒤 받침: 십자머리 귀 옆의 틈(한쪽), 폭

# 틀(앞에서 본 것)
SLOT_HW = AX + RR + RG                                 # 안내 면(A)까지의 반폭
FR_Y0, FR_Y1 = K.BASE_TOP, 101.0                       # FR_Y1: 틀과 안내 면의 위 끝
FLOOR = 10.5                                           # 틀 아래 이음의 윗면
RAIL0 = 74.0                                           # 안내 면 A 의 아래 끝. 그 아래는 넓게 비움
BAY_HW = 38.4                                          # 안내 면 아래 빈 곳의 반폭(롤러가 와도 손가락이 안 낌)
FR_W = 57.0                                            # 틀의 반폭

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_D0, Z_D1 = 2.1, 10.0                                 # 크랭크 원판
CB_R, CB_H = 5.5, 2.0                                  # 원판 앞면의 오목한 자리(축 앞 고리가 들어감)
Z_F0, Z_F1 = 6.0, 14.0                                 # 틀 판(뒤는 네모 다리 0~6). 앞면이 20 mm 꼬치 끝과 나란함
Z_S0, Z_FL = 1.0, 5.7                                  # 십자머리 뒷면, 뒤 가로 막대 앞면
Z_W0, Z_W1, Z_W2 = 6.0, 14.0, 16.1                     # 롤러: 뒷면, 앞 테(45도 비탈)가 시작하는 곳, 앞면
Z_R0, Z_R1 = 18.2, 22.7                                # 연결 막대
Z_END = 24.8                                           # 앞 고리의 앞면

SK_AX, SK_W, SK_MID, SK_PIN = 20, 20, 25, 40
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
SY0 = state(0.0)[1]
BETA_MAX = math.asin(R / L) / DEG
POSES = [float(a) for a in range(0, 360, 15)]


def roll(sy):
    """롤러가 미끄러지지 않고 굴렀을 때 (왼쪽, 오른쪽) 롤러가 돈 각(도, 반시계 +). 올라갈 때 왼쪽은 반시계, 오른쪽은 시계"""
    a = (sy - SY0) / RR / DEG
    return a, -a


# ═════════════════ 평면 윤곽 ═════════════════
def frame_outline():
    return Polygon([(-FR_W, FR_Y0), (FR_W, FR_Y0), (FR_W, FR_Y1 - 4), (FR_W - 4, FR_Y1), (-FR_W + 4, FR_Y1), (-FR_W, FR_Y1 - 4)])


def window_plan():
    """안내 면 A 둘 사이(위는 열림)와 그 아래의 넓은 빈 곳"""
    return unary_union([box(-SLOT_HW, RAIL0, SLOT_HW, FR_Y1 + 10.0), box(-BAY_HW, FLOOR, BAY_HW, RAIL0)])


def rib_plan():
    """틀 뒤의 받침 둘: 십자머리 귀의 바깥 옆을 잡아 기울지 않게 함"""
    x0 = BW + RIB_G
    return unary_union([box(x0, RAIL0, x0 + RIB_W, FR_Y1), box(-x0 - RIB_W, RAIL0, -x0, FR_Y1)])


def rib_hold():
    """귀가 받침에 겹치는 가장 짧은 길이, 그때 기울 수 있는 각(도)"""
    n = min(min(sy + EAR_HI - 2.0, FR_Y1) - max(sy - EAR_LO + 2.0, RAIL0) for sy in np.linspace(SY_LO, SY_HI, 73))
    return float(n), math.degrees(math.atan(2 * RIB_G / n))


def pegs_xy():
    return [K.hole(h) for h in H_FR]


def frame_plan():
    g = frame_outline().difference(window_plan())
    return g.difference(unary_union([K.fit_hole(*c) for c in pegs_xy()]))


def foot_plan(c):
    return box(c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6)


def down_plan():
    """목 + 피스톤(가운데 핀이 원점)"""
    return unary_union([box(-NW / 2, -DP - 1.0, NW / 2, 0), rounded(-PHW, -DP - PH, PHW, -DP, 0.8)])


def groove_plan():
    h, w, _ = GROOVE
    return box(-PHW - 1, -DP - PH + h - w / 2, PHW + 1, -DP - PH + h + w / 2)


def bar_plan():
    """십자머리의 뒤 가로 막대와 양 끝의 귀(틀 뒷면에 닿는 곳)"""
    ears = [rounded(s * EAR_X if s > 0 else -BW, -EAR_LO, BW if s > 0 else -EAR_X, EAR_HI, 2.0) for s in (-1, 1)]
    return unary_union([rounded(-BW, -BH, BW, BH, 2.0), *ears])


def boss_plan():
    return rounded(-SW / 2, -BH, SW / 2, BH, 1.5)


PINS = [(-AX, 0.0), (0.0, 0.0), (AX, 0.0)]


def head_front():
    return unary_union([boss_plan(), down_plan()])


def head_plan():
    """앞에서 본 십자머리(꼬치 구멍을 뺌)"""
    return unary_union([bar_plan(), down_plan()]).difference(unary_union([K.fit_hole(*c) for c in PINS]))


def mark_plan():
    r0, r1, w = MARK
    return box(r0, -w / 2, r1, w / 2)


def roller_face(phi):
    """앞에서 본 롤러(핀이 원점)"""
    return circ(RF).difference(K.turn_hole()).difference(affinity.rotate(mark_plan(), phi, origin=(0, 0)))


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
    for c in pegs_xy():
        m += K.prism(foot_plan(c).difference(K.fit_hole(*c)), 0.0, Z_F0 + 0.01)
    return m + K.prism(rib_plan(), 0.0, Z_F0 + 0.01)


@lru_cache(None)
def head_local():
    m = K.prism(unary_union([bar_plan(), down_plan()]), Z_S0, Z_FL) + K.prism(head_front(), Z_FL - 0.01, Z_F1)
    m -= K.prism(groove_plan(), Z_F1 - GROOVE[2], Z_F1 + 1)
    for c in PINS:
        m -= cyl(K.FIT_D / 2, -1, 60, c)
    return m


@lru_cache(None)
def roller_local():
    """롤러: 둥근 면 + 앞 테. 앞 테 가장자리에 파인 자리 하나(앞뒤로 뚫림)"""
    m = mf.Manifold.revolve(mf.CrossSection([[(0.0, Z_W0), (RR, Z_W0), (RR, Z_W1), (RF, Z_W2), (0.0, Z_W2)]]), 128)
    m -= cyl(K.TURN_D / 2, -1, 40)
    return m - K.prism(mark_plan(), Z_W1, Z_W2 + 1)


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
    phi = roll(sy)
    d = {"크랭크 원판": disk_local().rotate((0, 0, th)).translate((CC[0], CC[1], 0)),
         "손잡이 꼬치": sk(P, Z_PIN0, Z_PIN0 + SK_PIN),
         "핀 고리 뒤": ring(P, Z_D1, 4.0), "핀 고리 앞": ring(P, Z_D1 + 4.0, 4.0), "핀 앞 고리": ring(P, Z_END - 2.0, 2.0),
         "연결 막대": rod_local().rotate((0, 0, beta)).translate((0.0, sy, 0.0)),
         "십자머리": at(head_local()),
         "가운데 꼬치": at(sk((0.0, 0.0), Z_S0, Z_S0 + SK_MID)), "가운데 뒤 고리": at(ring((0.0, 0.0), Z_F1, 4.0)), "가운데 앞 고리": at(ring((0.0, 0.0), Z_END - 2.0, 2.0))}
    for s_, nm, a in ((-1, "왼쪽", phi[0]), (1, "오른쪽", phi[1])):
        d[f"{nm} 롤러"] = roller_local().rotate((0, 0, a)).translate((s_ * AX, sy, 0.0))
        d[f"{nm} 롤러 꼬치"] = at(sk((s_ * AX, 0.0), Z_S0, Z_S0 + SK_W))
        d[f"{nm} 롤러 고리"] = at(ring((s_ * AX, 0.0), Z_W2 + 0.2, 2.0))
    return d


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="327-frame.stl", label="안내 면 틀(안내 면 A 둘, 뒤 받침, 네모 다리가 한 몸)", count=1, make=lambda: flat_make(frame_asm().rotate((180, 0, 0))), pose="넓은 앞면을 바닥에 놓고 네모 다리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="327-crosshead.stl", label="십자머리(피스톤 막대, 피스톤과 한 몸)", count=1, make=lambda: flat_make(head_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="327-roller.stl", label="롤러(앞 테가 있는 작은 바퀴)", count=2, make=lambda: flat_make(roller_local().rotate((180, 0, 0))), pose="넓은 앞 테를 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="327-crank.stl", label="크랭크 원판(바퀴)", count=1, make=lambda: flat_make(disk_local()), pose="오목한 무늬가 위로 가게 눕혀 뽑아요(서포트 없이)"),
    dict(file="327-rod.stl", label="연결 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="크랭크 축 꼬치", at=[H_C]),
    dict(len=SK_AX, count=len(H_FR), use="틀 다리 꼬치", at=list(H_FR)),
    dict(len=SK_W, count=2, use="롤러 핀 꼬치", at=["십자머리 왼쪽", "십자머리 오른쪽"]),
    dict(len=SK_MID, count=1, use="십자머리 가운데 핀 꼬치", at=["십자머리 가운데"]),
    dict(len=SK_PIN, count=1, use="크랭크 핀 겸 손잡이 꼬치", at=["크랭크 원판"]),
]
RINGS = {2: 6, 4: 3}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
STROKE = SY_HI - SY_LO

GUIDE = dict(
    principle="손잡이를 돌리면 연결 막대는 왼쪽 오른쪽으로 기울며 십자머리를 옆으로도 밀어요. 그때 롤러가 곧은 안내 면 A에 닿아 미끄러지지 않고 굴러요. "
              "그래서 십자머리와 한 몸인 피스톤 막대와 피스톤은 곧게만 오르내리고, 문지르는 대신 구르니 덜 뻑뻑해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 틀 뒤에서 십자머리의 가운데 통과 피스톤을 틀 안쪽에 끼워요. 넓은 가로 막대의 두 끝 귀는 틀 뒤의 긴 받침 둘 사이에 들어가요.",
        f"틀 앞에서 롤러 2개를 앞 테가 앞으로 오게 양쪽에 넣어요. {SK_W} mm 꼬치 2개를 십자머리 뒤에서 밀어 뒷면과 나란하게 하고, 앞에 2 mm 멈춤 고리를 1개씩 끼워요.",
        f"{SK_MID} mm 꼬치 1개를 십자머리 가운데 구멍에 뒤에서 밀어 뒷면과 나란하게 해요. 앞에 4 mm 멈춤 고리를 끼워요. 위아래로 밀어 롤러가 구르는지 봐요.",
        f"틀의 네모 다리를 뒤판에 대고 {SK_AX} mm 꼬치 6개를 앞에서 왼쪽 {', '.join(H_FR[:6])} 구멍에 끝이 틀 앞면과 나란해질 때까지 꽂아요. 틀 밑은 바닥판에 닿아요.",
        f"오른쪽도 {SK_AX} mm 꼬치 6개를 {', '.join(H_FR[6:])} 구멍에 똑같이 꽂아요. 틀이 흔들리지 않는지 봐요.",
        f"{H_C} 구멍에 {SK_AX} mm 꼬치 1개를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 끼워요. {SK_PIN} mm 꼬치 1개를 크랭크 원판의 옆 구멍에 뒤에서 앞으로 밀어 뒷면과 나란하게 해요.",
        "원판의 가운데 구멍을 축 꼬치에 끼우고 앞의 오목한 자리에 2 mm 멈춤 고리를 밀어 넣어요. 원판이 잘 돌아야 해요.",
        "긴 꼬치에 4 mm 고리 2개를 끼워요. 연결 막대의 한쪽 구멍은 긴 꼬치에, 다른 쪽 구멍은 십자머리 가운데 꼬치에 끼워요. 두 꼬치 앞에 2 mm 고리를 1개씩 끼워요.",
        "앞으로 나온 긴 꼬치 끝을 손잡이로 잡고 천천히 돌려요. 롤러 앞 테의 파인 자리를 보며 언제 어느 롤러가 구르는지 살펴봐요.",
    ],
    ask=["롤러 앞 테의 파인 자리를 보세요. 십자머리가 올라갈 때와 내려올 때 롤러는 어느 쪽으로 돌까요? 왼쪽과 오른쪽 롤러는 왜 서로 반대로 돌까요?",
         "롤러를 빼고 네모 막대를 문지르며 오르내리게 하면 손잡이를 돌리는 느낌이 어떻게 달라질까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 김이 피스톤을 밀지만 여기서는 손잡이를 돌려 피스톤을 움직여요.",
        "책의 안내 막대 A는 틀에 따로 붙인 쇠 막대지만 여기서는 틀의 두 기둥 안쪽 면이 안내 면 A예요.",
        "롤러는 안내 면과 한쪽 0.3 mm 틈이 있어서 양쪽이 함께 닿지는 않아요. 연결 막대가 미는 쪽 롤러만 굴러가고 반대쪽 롤러는 쉬거나 헛돌 수 있어요. 3D 모델처럼 두 롤러가 늘 함께 구르지는 않아요.",
        "롤러의 앞뒤 테 가운데 비스듬한 앞 테만 두었어요. 뒤쪽은 십자머리의 가로 막대와 양 끝 귀가 틀 뒷면에 걸려 빠지지 않게 해요. 책에 없는 뒤 받침 둘을 틀 뒤에 더해 십자머리가 흔들흔들 기울지 않게 했어요.",
        f"롤러는 모델(지름 10 mm)보다 크게 지름 {2 * RR:g} mm로, 두 롤러 사이는 {2 * AX:g} mm로 했어요. 구멍과 꼬치가 들어가고 구르는 것이 보이게 하려고요.",
        "실린더는 만들지 않았어요. 피스톤을 좁게 해서 틀에 안 닿게 했고, 안내 면 A 아래는 넓게 비웠어요. 좁은 벽 옆을 지나가면 손가락이 낄 수 있어서예요.",
        "안내 면 A는 짧아요. 맨 위와 맨 아래에서는 롤러가 안내 면 끝을 조금 지나가고, 그때는 뒤 받침이 옆을 잡아요. 그 자리에서는 연결 막대가 거의 곧게 서서 옆으로 미는 힘이 작아요.",
        "기둥 둘은 아래 이음으로만 이은 틀 한 판으로 했고 위의 들보는 없앴어요. 올라오는 십자머리와 들보 사이에 손가락이 끼기 때문이에요. 크랭크 축은 뒤판이 받쳐요.",
        "뒤의 큰 바퀴(플라이휠)와 크랭크 팔은 작은 원판 하나로 합쳤어요. 무거운 바퀴처럼 힘을 모아 두지는 않아요.",
        f"모델(책의 기계를 본뜬 3D 설계)의 크랭크 반지름은 12.5 mm인데 손잡이가 잘 돌게 {R:g} mm로 키웠어요. 연결 막대는 크랭크의 3.8배에서 {L / R:.1f}배가 되어 {BETA_MAX:.0f}도까지 기울어요. 오르내리는 높이는 {STROKE:g} mm예요.",
        f"크랭크 축은 모델 자리(높이 114.5 mm)에서 {H_C} 구멍(150 mm)으로 올렸고, 원판 윗부분은 뒤판보다 3 mm 올라가요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "틀의 두 기둥은 아래의 얇은 이음(두께 2.5 mm)으로만 이어져 있으니 뒤판에 달기 전에는 벌리거나 비틀지 말아요. "
         "롤러가 뻑뻑하면 구멍과 둥근 면의 거친 곳을 사포로 살살 문질러요. 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. 롤러의 파인 자리 둘레를 사인펜으로 칠하면 도는 것이 잘 보여요. "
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


ARM_Z = (Z_R0 + Z_R1) / 2 - (Z_F0 + Z_F1) / 2          # 막대가 미는 높이에서 안내 면 가운데까지
ARM_X = 2 * (SLOT_HW + 1.0)                            # 좌우로 비틀림을 받는 두 곳의 옆 거리
ROLL = K.TURN_D / 2 / RR                               # 구르는 롤러의 걸림(핀에서 문지르는 반지름 / 롤러 반지름)
FL_Y = math.sqrt(RF ** 2 - (AX - SLOT_HW + 0.0) ** 2) if RF > abs(SLOT_HW - AX) else 0.0   # 앞 테가 틀 앞면에 걸치는 반높이


def arm_y(sy):
    """앞뒤 비틀림(위아래로 떨어진 두 곳): 귀가 한쪽 끝은 틀 뒷면에, 다른 끝은 뒤판에 닿음. 두 방향 가운데 짧은 쪽"""
    return min(min(sy + EAR_HI, FR_Y1) - (sy - EAR_LO), (sy + EAR_HI) - max(sy - EAR_LO, RAIL0))


def drag(th, roll_=ROLL):
    """오르내림 힘 1 N 이 만드는 걸림 N(마찰 1 일 때): 옆 힘(롤러가 구름) + 좌우 비틀림 + 앞뒤 비틀림"""
    _, sy, beta = state(th)
    return math.tan(abs(beta) * DEG) * (roll_ + 2.0 * ARM_Z / ARM_X) + 2.0 * ARM_Z / arm_y(sy)


def load_n():
    return (mass_g(head_local()) + 2 * mass_g(roller_local()) + mass_g(rod_local())) * G9 + 1.0


def hand_need(mu, slant):
    """손잡이를 돌리는 힘 N(가장 센 각). 끝에 1 N 짐, 안내 걸림, 세 관절 마찰"""
    W, worst = load_n(), 0.0
    for th in np.arange(0.0, 360.0, 5.0):
        _, sy, beta = state(th)
        dsy = abs(state(th + 0.5)[1] - state(th - 0.5)[1]) / DEG          # mm / rad
        k = 1.0 - mu * drag(th)
        if k <= 0:
            return math.inf
        Q = W / k
        joint = mu * Q / math.cos(beta * DEG) * K.TURN_D / 2 * 3.0
        worst = max(worst, (Q * dsy + joint) / (R * math.cos(slant * DEG)))
    return worst


def mu_lock():
    return min(1.0 / drag(th) for th in np.arange(0.0, 360.0, 2.0))


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    out = [("크랭크 축 꼬치(원판을 50 뉴턴으로 누를 때)", X.skewer(H, (Z_D0 + Z_D1) / 2, d, "외팔"), X.LIM_SK),
           ("손잡이 꼬치(10 뉴턴으로 돌릴 때)", X.skewer(10.0, Z_GRIP - Z_D1, d, "외팔"), X.LIM_SK),
           ("크랭크 핀(막대 가운데를 50 뉴턴으로 눌러 두 핀이 나눠 받을 때)", X.skewer(H / 2, (Z_R0 + Z_R1) / 2 - Z_D1, d, "외팔"), X.LIM_SK),
           ("십자머리 가운데 핀(같은 힘)", X.skewer(H / 2, (Z_R0 + Z_R1) / 2 - Z_F1, d, "외팔"), X.LIM_SK),
           ("롤러 핀(옆으로 50 뉴턴)", X.skewer(H, (Z_W0 + Z_W1) / 2 - Z_FL, d, "외팔"), X.LIM_SK)]
    arm, th = DP - BH, Z_F1 - Z_S0
    out.append(("피스톤 목 옆 굽힘(피스톤을 50 뉴턴으로 옆으로 밀 때)", H * arm / (th * NW ** 2 / 6), X.LIM_P))
    out.append(("피스톤 목 앞뒤 굽힘(두 기둥 사이로 손가락이 10 뉴턴으로 누를 때)", 10.0 * arm / (NW * th ** 2 / 6), X.LIM_P))
    out.append(("연결 막대(50 뉴턴으로 당길 때 구멍 둘레)", X.KT_HOLE * H / ((12.0 - K.TURN_D) * (Z_R1 - Z_R0)), X.LIM_P))
    out.append(("틀의 안내 면 옆 기둥(가운데를 50 뉴턴으로 옆으로 밀 때)", H * 90.0 / 4 / ((Z_F1 - Z_F0) * (FR_W - BAY_HW) ** 2 / 6), X.LIM_P))
    out.append(("십자머리 귀(앞으로 50 뉴턴으로 당길 때)", H / 2 * (EAR_LO - BH) / ((BW - EAR_X) * (Z_FL - Z_S0) ** 2 / 6), X.LIM_P))
    out.append(("롤러 앞 테(뒤로 50 뉴턴을 두 테가 나눠 받을 때)", H / 2 * (AX + RF - SLOT_HW) / (2 * FL_Y * (Z_W2 - Z_W1) ** 2 / 6), X.LIM_P))
    return out


def pull():
    front = [(x, y, Z_F1) for x in (-FR_W, 0.0, FR_W) for y in (FR_Y0 + 5, 65.0, FR_Y1) if abs(x) > 1]
    foot = unary_union([foot_plan(c) for c in pegs_xy()])
    return X.anchor_pull(foot, pegs_xy(), {"틀의 앞면": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    rollers = unary_union([circ(RF, (-AX, 0.0)), circ(RF, (AX, 0.0))])
    return {"크랭크 원판": ("W", fat(circ(RD, n=160)), Z_D1),
            "손잡이 꼬치": ("W", fat(circ(K.SKEWER_D / 2, (R, 0.0))), Z_PIN0 + SK_PIN),
            "핀 고리": ("W", fat(circ(K.RING_OD / 2, (R, 0.0))), Z_END),
            "연결 막대": ("R", fat(rod_plan()), Z_R1),
            "롤러 고리": ("S", fat(unary_union([circ(K.RING_OD / 2, (s_ * AX, 0.0)) for s_ in (-1, 1)])), Z_W2 + 2.2),
            "피스톤": ("S", fat(unary_union([head_front(), rollers])), Z_W2),
            "가운데 고리": ("S", fat(circ(K.RING_OD / 2)), Z_END),
            "틀": ("fix", frame_outline().difference(window_plan()).buffer(e, 8) if e else frame_outline().difference(window_plan()), Z_F1),
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, CC)), -K.BOARD_T + SK_AX),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def pinch_skip():
    face = "틀의 앞면(14)보다 앞에서 지나가고 그 자리에 틀에서 튀어나온 벽이 없음"
    ahead = "원판의 앞면에서 8 mm 넘게 앞을 지나가 손가락(지름 10)이 사이에 못 들어감"
    joint = "핀으로 이어진 관절"
    out = {frozenset(("롤러 고리", "틀")): face, frozenset(("가운데 고리", "틀")): face, frozenset(("연결 막대", "틀")): face,
           frozenset(("연결 막대", "크랭크 원판")): ahead, frozenset(("연결 막대", "축 꼬치")): "앞뒤 틈이 4.2 mm 라 손가락이 못 들어감",
           frozenset(("연결 막대", "피스톤")): joint, frozenset(("연결 막대", "핀 고리")): joint, frozenset(("연결 막대", "손잡이 꼬치")): joint,
           frozenset(("연결 막대", "가운데 고리")): joint, frozenset(("연결 막대", "롤러 고리")): "옆 틈이 4 mm 넘어 손가락이 못 들어감",
           frozenset(("피스톤", "바닥판")): "사이에 틀의 아래 이음이 있고 피스톤은 바닥판에서 19 mm 넘게 위에 있음(이음과의 사이는 아래 줄에서 따로 셈)"}
    return out


@lru_cache(None)
def nip():
    def fn(t, e):
        _, sy, beta = state(t)
        return {"W": (t, CC), "R": (beta, (0.0, sy)), "S": (0.0, (0.0, sy))}
    path = X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름과 막대 길이로 정해지고 뽑기 오차에 안 바뀜")
    why = "놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"
    a = rib_hold()[1]                                       # 십자머리는 옆으로 롤러 틈만큼 놀고, 받침 틈만큼 기움
    play = [(a, 0.0, 0.0), (-a, 0.0, 0.0), (0.0, RG, 0.0), (0.0, -RG, 0.0)]
    return X.Pinch(pinch_bodies, [path], skip=pinch_skip(), plays={"S": play}, no_play={"W": why, "R": why})


@lru_cache(None)
def nip_floor():
    """피스톤 아래 면과 틀 아래 이음 사이만"""
    def bodies(e):
        fat = lambda g: g.buffer(e, 8) if e else g                             # noqa: E731
        return {"피스톤": ("S", fat(rounded(-PHW, -DP - PH, PHW, -DP, 0.8)), Z_F1),
                "손잡이": ("W", fat(circ(K.SKEWER_D / 2, (R, 0.0))), Z_PIN0 + SK_PIN),           # 손이 간 거리를 재는 곳
                "틀 바닥": ("fix", fat(box(-BAY_HW, FR_Y0, BAY_HW, FLOOR)), Z_F1)}

    def fn(t, e):
        return {"W": (t, CC), "S": (0.0, (0.0, state(t)[1]))}
    path = X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름과 막대 길이로 정해지고 뽑기 오차에 안 바뀜")
    why = "놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"
    return X.Pinch(bodies, [path], no_play={"S": why, "W": why}, skip={frozenset(("손잡이", "틀 바닥")): "틀에서 앞으로 16 mm 넘게 떨어져 지나감",
                                                                        frozenset(("손잡이", "피스톤")): "앞뒤로 16 mm 넘게 떨어짐"})


# ═════════════════ 검사 ═════════════════
def seen():
    def roller_(th):
        sy = state(th)[1]
        return [np.array([*pol(r, a, (s_ * AX, sy)), Z_W2 + 0.05]) for s_ in (-1, 1) for r in (6.5, 8.5) for a in range(0, 360, 30)]

    def piston_(th):
        sy = state(th)[1]
        return [np.array([x, sy - DP - PH + y, Z_F1 + 0.05]) for x in (-8, -4, 4, 8) for y in (1.5, 3.0, 6.8)]

    def rod_(th):
        _, sy, beta = state(th)
        return [np.array([*pol(s, 90 + beta, (0.0, sy)), Z_R1 + 0.05]) for s in np.arange(10.0, L - 8.0, 3.0)]

    def crank_(th):
        return [np.array([*pol(r, a + th, CC), Z_D1 + 0.05]) for a in range(60, 330, 20) for r in (15.0, 23.0)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.72, 5.4), (0.0, 1.72, 0.0), (0.0, 90.0, 12.0), 50.0)
    return X.seen({"롤러": roller_, "피스톤": piston_, "연결 막대": rod_, "크랭크 원판": crank_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_FR))
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위", holes_ok and FR_Y0 >= K.BASE_TOP and min(c[1] - 6 for c in pegs_xy()) > K.BASE_TOP,
             f"크랭크 축 {H_C}, 틀 다리 {', '.join(H_FR)}. 틀 높이 {FR_Y0:g}에서 {FR_Y1:g}, 원판 위 끝 {CC[1] + RD:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    fine = np.arange(0.0, 360.0, 1.0)
    st = [state(a) for a in fine]
    px = [p[0] - CC[0] for p, _, _ in st]
    sys_ = [s for _, s, _ in st]
    dist = [math.hypot(p[0], p[1] - s) for p, s, _ in st]
    end = [pol(L, 90 + b, (0.0, s)) for _, s, b in st]
    link = max(math.dist(q, p) for q, (p, _, _) in zip(end, st))
    stroke = max(sys_) - min(sys_)
    rows.add("요점: 크랭크 핀은 좌우로 오가는데 십자머리는 안내 면 가운데 선에서만 오르내림, 오르내림이 크랭크 지름",
             abs(stroke - 2 * R) < 0.01 and max(px) - min(px) > 2 * R - 0.01 and max(abs(d - L) for d in dist) < 1e-6 and link < 1e-6,
             f"크랭크 핀 좌우 {max(px) - min(px):.1f} mm, 십자머리 좌우 놀음은 롤러 틈 {RG:g} mm뿐, 오르내림 {stroke:.1f} mm, 막대 기울기 {BETA_MAX:.1f}도까지(원본 15.3)")
    turn = (SY_HI - SY_LO) / RR / DEG
    a, b, c = (roll(state(t)[1]) for t in (0.0, 1.0, 90.0))
    # 롤러 면에서 안내 면에 닿는 점의 속도(올라감 1 mm 마다): 0 이면 안 미끄러짐
    slip = max(abs((roll(s + 0.5)[i] - roll(s - 0.5)[i]) * DEG * (RR if i else -RR) + 1.0) for i in (0, 1) for s in (SY_LO + 1, SY0, SY_HI - 1))
    rows.add("요점: 롤러가 안내 면을 미끄러지지 않고 구름(돈 각 = 올라간 길이 나누기 롤러 반지름), 왼쪽과 오른쪽이 반대로 돎",
             slip < 1e-9 and c[0] > 0 > c[1] and turn > 180,
             f"한 번 오를 때 롤러가 {turn:.0f}도 돎(원본 286), 닿는 점의 미끄럼 {slip:.6f}. 왼쪽은 올라갈 때 반시계, 오른쪽은 시계")
    rows.add("요점: 눌린 롤러는 미끄러지지 않고 구름(안내 면 마찰이 핀 마찰의 0.5배만 되어도), 옆 힘의 걸림이 미끄럼보다 작음",
             ROLL <= 0.5, f"구를 때 걸림은 같은 마찰로 문지를 때의 {ROLL:.2f}배(핀에서 문지르는 반지름 {K.TURN_D / 2:.1f}, 롤러 반지름 {RR:g})")
    on = (min(FR_Y1, SY_HI) - max(RAIL0, SY_LO)) / (SY_HI - SY_LO)
    rows.add("롤러 가운데가 오르내림의 3분의 2 넘게 안내 면 A 옆에 있고 끝에서는 8 mm 넘게 안 벗어남, 피스톤과 아래 이음 사이 16 mm 이상, 피스톤 옆은 손가락(지름 16)이 조이지 않게 넓음",
             on >= 0.66 and SY_HI - FR_Y1 < RR and RAIL0 - SY_LO < RR and SY_LO - DP - PH - FLOOR >= 16.0 and BAY_HW - PHW >= 16.0 and DP - RF >= 16.0 and AX - RF >= K.RING_OD / 2 + 0.5,
             f"롤러 가운데 {SY_LO:g}에서 {SY_HI:g}, 안내 면 {RAIL0:g}에서 {FR_Y1:g}({100 * on:.0f}퍼센트). 위 끝에서 {SY_HI - FR_Y1:g}, 아래 끝에서 {RAIL0 - SY_LO:g} 벗어남(그때 옆은 뒤 받침이 잡음). 피스톤 아래 끝 {SY_LO - DP - PH:g}(이음 {FLOOR:g}), 피스톤과 빈 곳 벽 {BAY_HW - PHW:.1f}, 앞 테와 피스톤 {DP - RF:g}")
    hold, tilt = rib_hold()
    rows.add("뒤 받침이 십자머리 귀를 늘 10 mm 넘게 잡고 기울기 5도 아래, 받침 틈이 롤러 틈보다 커서 안내는 롤러가 함", hold >= 10.0 and tilt <= 5.0 and RG < RIB_G <= RG + 0.15,
             f"겹치는 길이 {hold:.1f} mm 이상, 기울기 {tilt:.1f}도까지, 옆 틈 받침 {RIB_G:g} mm, 롤러 {RG:g} mm")
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", R >= 18 and Z_PIN0 + SK_PIN >= Z_END + 15, f"반지름 {R:g} mm, 앞 고리 앞으로 {Z_PIN0 + SK_PIN - Z_END:g} mm 나옴")
    rows.add("안내가 안 잠김: 옆 힘과 비틀림의 걸림을 넣어 잠기는 마찰 계수가 0.847 넘음", mu_lock() >= X.LOCK_NEED,
             f"잠기기 시작하는 마찰 계수 {mu_lock():.2f}(2도마다 셈, 막대 앞뒤 거리 {ARM_Z:.1f} mm, 좌우 받침 거리 {ARM_X:.1f} mm, 위아래 받침 거리 {min(arm_y(s) for s in sys_):.1f} mm 이상)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *X.pinch_jobs("nip_floor()", 2)])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 원판과 틀, 손잡이, 바닥판")
    rows.pinch(nip_floor().merge([J[j] for j in X.pinch_jobs("nip_floor()", 2)]), "손가락 끼임: 피스톤 아래 면과 틀 바닥")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(90.0)
    m0 = movers(0.0)
    stop = {"십자머리가 앞으로": X.first_stop(m["십자머리"], [S["틀"]], (0, 0, 1)), "가운데 높이에서 왼쪽 롤러가 뒤로": X.first_stop(m0["왼쪽 롤러"], [S["틀"]], (0, 0, -1)),
            "가운데 높이에서 오른쪽 롤러가 뒤로": X.first_stop(m0["오른쪽 롤러"], [S["틀"]], (0, 0, -1)), "왼쪽 롤러가 앞으로": X.first_stop(m["왼쪽 롤러"], [m["왼쪽 롤러 고리"]], (0, 0, 1)),
            "오른쪽 롤러가 앞으로": X.first_stop(m["오른쪽 롤러"], [m["오른쪽 롤러 고리"]], (0, 0, 1)),
            "원판이 앞으로": X.first_stop(m["크랭크 원판"], [S["축 앞 고리"]], (0, 0, 1)), "원판이 뒤로": X.first_stop(m["크랭크 원판"], [S["축 뒤 고리"]], (0, 0, -1)),
            "막대가 앞으로": X.first_stop(m["연결 막대"], [m["핀 앞 고리"], m["가운데 앞 고리"]], (0, 0, 1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 0.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    b0 = movers(0.0)
    unit = [("십자머리", b0["십자머리"], back, 20)]
    unit += [(f"{n_} 롤러", b0[f"{n_} 롤러"], z, 20) for n_ in ("왼쪽", "오른쪽")]
    unit += [(f"{n_} 롤러 꼬치", b0[f"{n_} 롤러 꼬치"], back, 25) for n_ in ("왼쪽", "오른쪽")]
    unit += [(f"{n_} 롤러 고리", b0[f"{n_} 롤러 고리"], z, 20) for n_ in ("왼쪽", "오른쪽")]
    unit += [("가운데 꼬치", b0["가운데 꼬치"], back, 30), ("가운데 뒤 고리", b0["가운데 뒤 고리"], z, 20)]
    sub = X.assembly([S["틀"]], unit)
    whole = S["틀"]
    for u in unit:
        whole = whole + u[1]
    todo = [("틀 묶음", whole, z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 25) for h in H_FR),
            ("축 꼬치", S["축 꼬치"], z, 25), ("축 뒤 고리", S["축 뒤 고리"], z, 25), ("원판과 손잡이 꼬치", b0["크랭크 원판"] + b0["손잡이 꼬치"], z, 30),
            ("축 앞 고리", S["축 앞 고리"], z, 45), ("핀 고리 뒤", b0["핀 고리 뒤"], z, 45), ("핀 고리 앞", b0["핀 고리 앞"], z, 45), ("연결 막대", b0["연결 막대"], z, 45),
            ("핀 앞 고리", b0["핀 앞 고리"], z, 45), ("가운데 앞 고리", b0["가운데 앞 고리"], z, 45)]
    od = sub + X.assembly([S["뒤판"], S["바닥판"]], todo)
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    front = {"축": SK_AX - K.BOARD_T, "틀 다리": SK_AX - K.BOARD_T}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 60 mm 이내, 꼬치 끝이 다음 층에 안 걸림",
             all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(front.values()) <= 60 and SK_AX - K.BOARD_T < Z_R0 and Z_S0 + SK_MID >= Z_END and Z_S0 + SK_W >= Z_W2 + 2.2 and Z_PIN0 + SK_PIN <= 60,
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
COL = {"틀": ("#cbd5e1", "#475569"), "원판": ("#fdba74", "#9a3412"), "십자머리": ("#fde047", "#854d0e"), "롤러": ("#5eead4", "#115e59"), "막대": ("#93c5fd", "#1e40af")}


def front(th):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    P, sy, beta = state(th)
    mv = lambda g, x=0.0: affinity.translate(g, x, sy)                        # noqa: E731
    a, b = roll(sy)
    return {"원판": affinity.translate(affinity.rotate(circ(RD, n=160).difference(K.turn_hole()), th, origin=(0, 0)), *CC),
            "십자머리": mv(head_plan()), "틀": frame_plan(), "통": mv(head_front().difference(K.fit_hole())),
            "롤러": unary_union([mv(roller_face(a), -AX), mv(roller_face(b), AX)]),
            "막대": affinity.translate(affinity.rotate(rod_plan(), beta, origin=(0, 0)), 0.0, sy)}


def draw_assembly():
    f = K.Fig(1300, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "크랭크를 돌리면 연결 막대는 기울고, 롤러가 안내 면 A를 굴러 십자머리와 피스톤은 곧게 오르내려요", "s", "start", px=True)
    s = 4.0
    f.at(400, 850, s)
    f.board(cols=("E", "Q"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = 30.0
    g = front(th)
    P, sy, beta = state(th)
    for k, c in (("원판", "원판"), ("십자머리", "십자머리"), ("틀", "틀"), ("통", "십자머리"), ("롤러", "롤러"), ("막대", "막대")):
        f.path(g[k], *COL[c], 1.0, 0.92)
    for s_ in (-1, 1):
        f.line(s_ * SLOT_HW, RAIL0 + 0.5, s_ * SLOT_HW, FR_Y1 - 0.5, "arr", False, False)
    f.skewer_end(*CC, name=H_C)
    for h in H_FR:                                                      # 꼬치가 붙어 있어 이름은 옆에 적음
        c = K.hole(h)
        f.skewer_end(*c, name="")
        f.text(c[0] + (-3.6 if h[0] == "F" else 3.6 if h[0] == "P" else 0.0), c[1] - (1.0 if h[0] in "FP" else 5.5), h, "s", "end" if h[0] == "F" else "start" if h[0] == "P" else "middle")
    for c in (P, (0.0, sy), (-AX, sy), (AX, sy)):
        f.skewer_end(*c, name="")
    f.arc_arrow(CC[0], CC[1], 30.0, 50, 130)
    f.arc_arrow(-AX, sy, 13.0, 200, 250)
    f.line(-63.0, sy - 14, -63.0, sy + 14, "arr", True, True)
    f.label(P[0] + 1, P[1] + 1, 66, 180, "손잡이(크랭크 핀)", "start")
    f.label(CC[0] - 18, CC[1] - 8, -78, 145, "크랭크 원판", "end")
    f.label(*pol(30, 90 + beta, (0.0, sy)), 66, 128, "연결 막대", "start")
    f.label(SLOT_HW, 98.0, 66, 108, "안내 면 A", "start")
    f.label(-SLOT_HW, 98.0, -78, 115, "안내 면 A", "end")
    f.label(AX + 6, sy - 5, 66, 85, "롤러", "start")
    f.label(-BW + 2, sy - EAR_LO + 9, -78, 75, "십자머리", "end")
    f.label(3.0, sy - 30, 66, 55, "피스톤 막대", "start")
    f.label(8.0, sy - DP - 4, 66, 35, "피스톤", "start")
    # 옆에서 본 앞뒤 차례
    f.text(860, 70, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 9.0
    rows_ = [("크랭크 축", [(-6, 0, "뒤판"), (0, 2, "고리 2"), (Z_D0, Z_D1 - CB_H, "원판"), (Z_D1 - CB_H, Z_D1, "고리 2")], 130, (-6, 14)),
             ("손잡이 꼬치", [(Z_D0, Z_D1, "원판"), (Z_D1, 14, "고리 4"), (14, 18, "고리 4"), (Z_R0, Z_R1, "막대"), (Z_END - 2, Z_END, "고리 2"), (Z_END, Z_PIN0 + SK_PIN, "손잡이")], 250, (Z_PIN0, Z_PIN0 + SK_PIN)),
             ("가운데 핀", [(Z_S0, Z_F1, "십자머리"), (Z_F1, 18, "고리 4"), (Z_R0, Z_R1, "막대"), (Z_END - 2, Z_END, "고리 2")], 370, (Z_S0, Z_S0 + SK_MID)),
             ("롤러 핀", [(Z_S0, Z_FL, "십자머리"), (Z_W0, Z_W1, "롤러"), (Z_W1, Z_W2, "앞 테"), (Z_W2 + 0.2, Z_W2 + 2.2, "고리 2")], 490, (Z_S0, Z_S0 + SK_W))]
    for nm, seg, y, length in rows_:
        f.raw(f'<text x="860" y="{y - 26}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        x0 = 920
        f.raw(f'<rect x="{x0 + length[0] * k:.1f}" y="{y - 3}" width="{(length[1] - length[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            if lab != "손잡이":
                f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 44
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    f.text(860, 580, f"손잡이를 한 바퀴 돌리면 피스톤이 {STROKE:g} mm 올라갔다 내려와요", "s", "start", px=True)
    f.text(860, 605, f"꼬치: {CUT_TXT}", "s", "start", px=True)
    f.text(860, 630, "멈춤 고리: 2 mm 6개, 4 mm 3개", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (195, 340, 3.0), "crosshead": (490, 340, 4.0), "roller": (668, 340, 5.0), "crank": (845, 340, 4.0), "rod": (1080, 340, 4.2)}
    more = {"frame": [f"안내 면 사이 {2 * SLOT_HW:g}", f"아래 바닥 두께 {FLOOR - FR_Y0:g}"], "crosshead": [f"롤러 핀 사이 {2 * AX:g}", f"피스톤 폭 {2 * PHW:g}"],
            "roller": [f"2개, 지름 {2 * RR:g}", f"앞 테 지름 {2 * RF:g}"], "crank": [f"핀 구멍은 가운데에서 {R:g}"], "rod": [f"두 구멍 사이 {L:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 660, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 6개, 4 mm 3개.",
                     "더 살 것은 없어요. 롤러만 2개를 뽑고 나머지는 하나씩 뽑아요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    P, sy, _ = state(0.0)
    fr, hd, boss, rl, dk, rd = q["틀"], q["십자머리"], q["통"], q["롤러"], q["원판"], q["막대"]
    head = [fr, boss]
    full = [fr, boss, rl]
    dkh = dk.difference(K.fit_hole(*P))
    pin = lambda x: circ(K.SKEWER_D / 2, (x, sy))                              # noqa: E731
    steps = [
        dict(cap=T[0], new=[hd.difference(fr)], old=[fr]),
        dict(cap=T[1], new=[rl, pin(-AX), pin(AX)], old=head),
        dict(cap=T[2], new=[pin(0.0), circ(K.RING_OD / 2, (0.0, sy)).difference(circ(K.SKEWER_D / 2, (0.0, sy)))], old=full),
        dict(cap=T[3], old=full, sk=H_FR[:6]),
        dict(cap=T[4], old=full, sk=H_FR[6:], sk_old=H_FR[:6]),
        dict(cap=T[5], old=full, sk=[H_C], sk_old=H_FR),
        dict(cap=T[6], new=[dkh], old=full, sk_old=H_FR),
        dict(cap=T[7], new=[rd], old=full + [dk], sk_old=H_FR),
        dict(cap=T[8], old=full + [dk, rd], sk_old=H_FR, spin=[(CC[0], CC[1], 30.0, 40, 140), (-AX, sy, 13.0, 190, 260), (AX, sy, 13.0, -10, -80)], arrows=[(-63, sy - 14, -63, sy + 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=4, pw=300,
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
    both = ("왼쪽", "오른쪽")
    return dict(turn=0, view=dict(az=-30, el=16), steps=[
        dict(text=T[0], add=[pr("frame", S["틀"]), pr("crosshead", m["십자머리"])]),
        dict(text=T[1], add=[*(pr("roller", m[f"{n} 롤러"]) for n in both), *(sk_(SK_W, "롤러 핀", m[f"{n} 롤러 꼬치"]) for n in both), *(rg(2, m[f"{n} 롤러 고리"]) for n in both)]),
        dict(text=T[2], add=[sk_(SK_MID, "가운데 핀", m["가운데 꼬치"]), rg(4, m["가운데 뒤 고리"])]),
        dict(text=T[3], add=[sk_(SK_AX, h, S[f"틀 꼬치 {h}"]) for h in H_FR[:6]]),
        dict(text=T[4], add=[sk_(SK_AX, h, S[f"틀 꼬치 {h}"]) for h in H_FR[6:]]),
        dict(text=T[5], add=[sk_(SK_AX, H_C, S["축 꼬치"]), rg(2, S["축 뒤 고리"]), sk_(SK_PIN, "손잡이", m["손잡이 꼬치"])]),
        dict(text=T[6], add=[pr("crank", m["크랭크 원판"]), rg(2, S["축 앞 고리"])]),
        dict(text=T[7], add=[rg(4, m["핀 고리 뒤"]), rg(4, m["핀 고리 앞"]), pr("rod", m["연결 막대"]), rg(2, m["핀 앞 고리"]), rg(2, m["가운데 앞 고리"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
