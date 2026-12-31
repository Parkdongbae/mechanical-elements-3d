# 330 연장 피스톤 막대 안내 — 출력만으로 만들기
# 피스톤 막대를 연결 막대의 핀 위로 길게 늘여 그 끝을 떨어진 안내 A 에 넣는다. 아래 피스톤(실린더)과 위 안내 A, 두 곳이 막대를 곧게 잡는다.
# 틀 앞은 좁은 세로 창이 난 판 한 장이 덮는다(갈래는 그 앞과 뒤를 지나므로 걸려 끼일 모서리가 없다).
# 늘인 막대가 올라온 자리에는 연결 막대가 지나가야 하므로, 연결 막대 아래쪽은 뒤 갈래와 앞 갈래 둘로 벌어져 막대를 사이에 낀다.
# 원본(src/mm507/models/m330.ts, kit/k330.ts, docs/mm507-sheets/330.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 크랭크 각은 반시계가 +, 0도는 크랭크 핀이 오른쪽, 270도는 아래.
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

NO = 330
NAME = "연장 피스톤 막대 안내"
MODEL = "m330"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K15"                                            # 크랭크 축
H_FR_A = ["G1", "G2", "O1", "O2"]                      # 틀 아래쪽 꼬치(양쪽 기둥의 아래)
H_FR_B = ["G5", "G8", "G9", "O5", "O8", "O9"]          # 틀 위쪽 꼬치
H_FR = H_FR_A + H_FR_B
CC = K.hole(H_C)
R = 18.0                                               # 크랭크 반지름(손잡이가 핀에 서므로 18 이상)
L = 110.0                                               # 연결 막대의 두 핀 사이
RD = 26.0                                              # 크랭크 원판 반지름

# 미끄럼 막대(가운데 핀이 원점)
ROD_W = 10.0                                           # 피스톤 막대 폭(처음부터 끝까지 같음. 튀어나온 턱이 없어야 손가락이 안 낌)
E_UP = 40.0                                            # 핀에서 늘인 막대 위 끝까지
PW, PH = 24.0, 7.0                                     # 피스톤 폭, 높이
DP = 14.5                                              # 핀에서 피스톤 윗면까지

# 연결 막대(아래 핀이 원점, 위 핀이 (0, L))
W_R = 24.0                                             # 뒤 갈래 폭: 뒤에서 늘인 막대가 갈래 밖으로 안 나올 만큼 넓게(벌어진 틈이 안 생김)
W_CR = 14.0                                            # 크라운 폭(위쪽 폭)
WIDE_Y0 = 32.0                                         # 뒤 갈래가 넓어지는 높이
WIDE_Y = 55.0                                          # 뒤 갈래를 넓게 두는 높이
W_F = 18.0                                             # 앞 갈래 폭(창 양옆에 줄기가 남게)
EYE_R = 7.5                                            # 크랭크 핀 눈의 반지름
H_D, H_D2 = 10.0, 9.6                                  # 손잡이 기둥(크랭크 핀) 지름: 마개가 물리는 아래, 그 위
H_TURN, H_FIT = H_D + 0.4, H_D + 0.15                  # 연결 막대가 도는 구멍, 마개가 꼭 끼는 구멍
COL_OD = 14.4                                          # 마개 바깥 지름
F_IN, F_TOP = 92.0, 102.0                               # 크라운(갈래를 잇는 덩어리)의 아래, 위
Y_CR = (F_IN + F_TOP) / 2                              # 크라운 꼬치 높이
WIN_HW, WIN_Y0, WIN_Y1 = 6.9, 8.0, 86.0               # 앞 갈래의 창

# 틀: 앞판 한 장(좁은 세로 창) + 그 뒤의 실린더 벽, 안내 A 벽, 두 기둥
GAP = 0.25                                             # 피스톤, 안내 A 의 한쪽 틈
BORE_HW = PW / 2 + GAP
CH_HALF = ROD_W / 2 + GAP
CYL_Y0, CYL_Y1 = 10.05, 54.5                           # 실린더 속 아래, 벽 윗끝
CYL_WALL, GA_HW = 10.0, 8.5
CYL_SLOPE = 0.45                                       # 실린더 벽 윗면의 기울기(약 24도)                            # 실린더 벽 두께, 안내 A 벽 바깥 반폭
PT = 111.0                                             # 앞판과 기둥의 위 끝(크랭크 핀 기둥, 마개, 원판은 그 위)
GA_Y0, GA_Y1 = 62.0, PT                                # 안내 A 벽(실린더와 떨어진 위쪽)
SLOT_Y1 = GA_Y1 - 2.5                                  # 안내 홈의 위 끝(위는 막힘)
SLOT_C = 3.4                                           # 가운데 창의 반폭(가운데 핀 꼬치가 지남)
SIDE = (5.6, 12.25)                                    # 옆 창(안쪽, 바깥쪽 |x|)
TIES = (28.0, 50.0, 72.0, 92.0)                        # 옆 창을 끊는 가로살의 가운데 높이
TIE_H = 2.2
FR_X0, FR_X1 = -46.0, 46.0
POST_X1, COL_X0 = -34.0, 34.0                          # 두 기둥의 안쪽 면

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_D0, Z_D1 = 2.1, 9.0                                  # 크랭크 원판
CB_R, CB_H = 5.5, 2.0                                  # 원판 앞면의 오목한 자리
Z_B0, Z_B1 = 9.3, 14.3                                 # 뒤 갈래(연결 막대)
Z_S0, Z_S1 = 14.7, 20.7                                # 미끄럼 막대 뒷면, 앞면
Z_F0, Z_CHN, Z_F1 = 14.8, 21.0, 23.5                   # 틀 앞판 뒷면, 안내 홈 바닥, 앞면
Z_FF0, Z_FF1 = 24.1, 29.1                              # 앞 갈래

SK_AX, SK_FR, SK_HA, SK_XH, SK_CR = 15, 30, 35, 25, 20
Z_HEND = 58.0                                          # 손잡이 기둥의 앞 끝
Z_COL0, Z_COL1 = 14.6, 16.6                            # 마개
Z_HA0 = Z_HEND - SK_HA                                 # 손잡이 속심 꼬치의 뒤 끝(앞 끝은 기둥 끝과 나란히)
Z_XH0 = Z_B0                                           # 가운데 핀 꼬치의 뒤 끝(뒤 갈래 뒷면과 나란히)
Z_CR0 = Z_FF1 - SK_CR                                  # 크라운 꼬치(앞 끝이 앞 갈래 앞면과 나란히)
RHO, G9 = 1.24e-3, 9.81e-3
ASM = 270.0                                            # 조립하는 자세(크랭크 핀이 아래)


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
    """크랭크 각 th(도) → (크랭크 핀 (x, y), 가운데 핀 높이, 연결 막대 기울기 도: 반시계가 +)"""
    P = pol(R, th, CC)
    sy = P[1] - math.sqrt(L * L - (P[0] - CC[0]) ** 2)
    beta = -math.atan2(P[0] - CC[0], P[1] - sy) / DEG
    return P, sy, beta


SY_LO, SY_HI = CC[1] - L - R, CC[1] - L + R
STROKE = SY_HI - SY_LO
BETA_MAX = math.asin(R / L) / DEG
POSES = [float(a) for a in range(0, 360, 15)]


# ═════════════════ 평면 윤곽 ═════════════════
def pegs_xy():
    return [K.hole(h) for h in H_FR]


def peg_holes():
    return unary_union([K.fit_hole(*c) for c in pegs_xy()])


def slots():
    """앞판의 창(사각형 목록). 모두 폭이 가는 손가락보다 좁음"""
    out = [box(-SLOT_C, CYL_Y0, SLOT_C, SLOT_Y1)]
    for (a, b), y0, y1 in ((SIDE, CYL_Y0, 106.0),):
        cuts = [y0, *(v for t in TIES if y0 < t < y1 for v in (t - TIE_H / 2, t + TIE_H / 2)), y1]
        for lo, hi in zip(cuts[::2], cuts[1::2]):
            win = box(a, lo, b, hi)
            # 안내 A 벽이 얹히는 자리는 앞판을 남김(벽이 창 위에 뜨지 않게)
            win = win.difference(box(0.0, GA_Y0, GA_HW, PT))
            out += [w for q in getattr(win, "geoms", [win]) if q.area > 1.0 for w in (q, affinity.scale(q, -1.0, 1.0, origin=(0, 0)))]
    return out


def front_plan():
    """틀의 앞판(앞에서 본 모양)"""
    return box(FR_X0, K.BASE_TOP, FR_X1, PT).difference(unary_union(slots()))


def cyl_plan():
    """앞판 뒤의 실린더 벽(두 옆벽과 바닥)"""
    right = Polygon([(BORE_HW, K.BASE_TOP), (BORE_HW + CYL_WALL, K.BASE_TOP), (BORE_HW + CYL_WALL, CYL_Y1 - CYL_WALL * CYL_SLOPE), (BORE_HW, CYL_Y1)])   # 윗면은 바깥으로 비탈: 갈래 옆에서 손가락이 밀려 나옴
    return unary_union([right, affinity.scale(right, -1.0, 1.0, origin=(0, 0)),
                        box(-BORE_HW - CYL_WALL, K.BASE_TOP, BORE_HW + CYL_WALL, CYL_Y0)])


def guide_plan():
    """앞판 뒤의 안내 A 벽(두 옆벽과 위를 막은 곳)"""
    return unary_union([box(-GA_HW, GA_Y0, -CH_HALF, PT), box(CH_HALF, GA_Y0, GA_HW, PT), box(-GA_HW, SLOT_Y1, GA_HW, PT)])


def ped_plan():
    """틀 뒤의 받침(뒤판에 닿는 곳): 두 기둥과 바닥 띠. 연결 막대가 지나는 가운데는 비움"""
    return unary_union([box(FR_X0, K.BASE_TOP, POST_X1, PT), box(COL_X0, K.BASE_TOP, FR_X1, PT), box(FR_X0, K.BASE_TOP, FR_X1, CYL_Y0)])


def openings():
    """앞판의 창마다 들어갈 수 있는 가장 굵은 손가락의 지름"""
    g = unary_union(slots())
    out = []
    for q in getattr(g, "geoms", [g]):
        lo, hi = 0.0, 40.0
        for _ in range(20):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if q.buffer(-m / 2, 32).is_empty else (m, hi)
        out.append(lo)
    return out


def slider_plan():
    """늘인 막대 + 아래 막대 + 피스톤(가운데 핀이 원점)"""
    return unary_union([box(-ROD_W / 2, -DP - 0.5, ROD_W / 2, E_UP), rounded(-PW / 2, -DP - PH, PW / 2, -DP, 2.0)])


def back_plan():
    """연결 막대 뒤 갈래: 아래 핀에서 크랭크 핀까지"""
    wide = unary_union([circ(W_CR / 2, (0.0, WIDE_Y0 - 14.0)), circ(W_R / 2, (0.0, WIDE_Y0)), circ(W_R / 2, (0.0, WIDE_Y)), circ(W_CR / 2, (0.0, WIDE_Y + 20.0))]).convex_hull     # 늘인 막대 끝이 오가는 높이만 넓게(아래는 좁게: 실린더 벽 모서리와 안 만남)
    g = unary_union([K.stadium((0, 0), (0, L), W_CR), wide, circ(EYE_R, (0, L))])
    return g.difference(unary_union([K.turn_hole(0, 0), circ(H_TURN / 2, (0, L), 128), K.fit_hole(0, Y_CR)]))


def crown_plan():
    return box(-W_CR / 2, F_IN, W_CR / 2, F_TOP).difference(K.fit_hole(0, Y_CR))


def fork_plan():
    """앞 갈래: 가운데에 창을 내어 늘인 막대가 보이게"""
    g = unary_union([K.stadium((0, 0), (0, F_TOP - W_F / 2), W_F), circ(W_F / 2), box(-W_CR / 2, F_IN, W_CR / 2, F_TOP)])
    win = rounded(-WIN_HW, WIN_Y0, WIN_HW, WIN_Y1, 2.0)
    return g.difference(unary_union([K.turn_hole(0, 0), K.fit_hole(0, Y_CR), win]))


def disk_recess():
    out = []
    for a in (90, 180, 270):
        out.append(Polygon([pol(10.0, a + d) for d in range(-32, 33, 4)] + [pol(21.0, a + d) for d in range(32, -33, -4)]))
    return unary_union(out)


# ═════════════════ 입체(조립 좌표, 축이나 핀이 원점) ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(front_plan(), Z_CHN, Z_F1) + K.prism(unary_union([cyl_plan(), guide_plan()]), Z_F0, Z_CHN + 0.01) + K.prism(ped_plan(), 0.0, Z_CHN + 0.01)
    return m - K.prism(peg_holes(), -1.0, Z_F1 + 1.0)


@lru_cache(None)
def slider_local():
    m = K.prism(slider_plan(), Z_S0, Z_S1)
    return m - cyl(K.FIT_D / 2, -1, 60)


@lru_cache(None)
def rod_local():
    m = K.prism(back_plan(), Z_B0, Z_B1)
    return m + K.prism(crown_plan(), Z_B1 - 0.01, Z_FF0)


@lru_cache(None)
def fork_local():
    return K.prism(fork_plan(), Z_FF0, Z_FF1)


@lru_cache(None)
def disk_flat():
    """크랭크 원판(손잡이 기둥을 뺀 것): 가운데는 도는 구멍"""
    m = K.prism(circ(RD, n=160), Z_D0, Z_D1) - cyl(K.TURN_D / 2, -1, 30)
    return m - K.prism(disk_recess(), Z_D1 - 1.0, Z_D1 + 1) - cyl(CB_R, Z_D1 - CB_H, Z_D1 + 1)


@lru_cache(None)
def disk_local():
    """원판 + (R, 0)의 손잡이 기둥(크랭크 핀을 겸함). 기둥 앞 끝에서 속심 꼬치 구멍"""
    c = (R, 0.0)
    post = cyl(H_D / 2, Z_D1 - 0.01, Z_COL1, c, 128) + cyl(H_D2 / 2, Z_COL1 - 0.01, Z_HEND, c, 128)
    return disk_flat() + post - cyl(K.FIT_D / 2, Z_HA0, Z_HEND + 1, c)


@lru_cache(None)
def collar_local():
    """손잡이 기둥에 끼우는 마개(핀이 원점)"""
    return cyl(COL_OD / 2, Z_COL0, Z_COL1, n=128) - cyl(H_FIT / 2, -1, 40, n=128)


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
        d[f"틀 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_FR)
    return d


def movers(th):
    P, sy, beta = state(th)
    at = lambda m: m.translate((0.0, sy, 0.0))                                 # noqa: E731
    rod = lambda m: m.rotate((0, 0, beta)).translate((0.0, sy, 0.0))           # noqa: E731
    return {"크랭크 원판": disk_local().rotate((0, 0, th)).translate((CC[0], CC[1], 0)),
            "손잡이 꼬치": sk(P, Z_HA0, Z_HA0 + SK_HA), "마개": collar_local().translate((P[0], P[1], 0)),
            "연결 막대": rod(rod_local()), "앞 갈래": rod(fork_local()),
            "크라운 꼬치": rod(sk((0.0, Y_CR), Z_CR0, Z_CR0 + SK_CR)),
            "미끄럼 막대": at(slider_local()),
            "가운데 핀 꼬치": at(sk((0.0, 0.0), Z_XH0, Z_XH0 + SK_XH)), "가운데 핀 고리": at(ring((0.0, 0.0), Z_FF1, 2.0))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="330-frame.stl", label="틀(앞판, 실린더, 안내 A, 두 기둥이 한 몸)", count=1, make=lambda: flat_make(frame_asm().rotate((180, 0, 0))), pose="넓은 앞면을 바닥에 놓고 뒤의 벽과 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="330-slider.stl", label="피스톤 막대(늘인 막대와 피스톤이 한 몸)", count=1, make=lambda: flat_make(slider_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="330-rod.stl", label="연결 막대(뒤 갈래와 크라운이 한 몸)", count=1, make=lambda: flat_make(rod_local()), pose="평평한 뒷면을 바닥에 놓고 네모 덩어리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="330-fork.stl", label="앞 갈래(가운데에 창)", count=1, make=lambda: flat_make(fork_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="330-crank.stl", label="크랭크 원판(바퀴와 손잡이 기둥이 한 몸)", count=1, make=lambda: flat_make(disk_local()), pose="원판을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="330-collar.stl", label="마개(동그란 고리)", count=1, make=lambda: flat_make(collar_local()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="크랭크 축 꼬치", at=[H_C]),
    dict(len=SK_FR, count=len(H_FR), use="틀 꼬치", at=list(H_FR)),
    dict(len=SK_HA, count=1, use="손잡이 속심 꼬치", at=["손잡이 기둥"]),
    dict(len=SK_XH, count=1, use="가운데 핀 꼬치", at=["가운데 핀"]),
    dict(len=SK_CR, count=1, use="갈래를 잇는 꼬치", at=["크라운"]),
]
RINGS = {2: 3, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="피스톤 막대를 연결 막대의 핀보다 위로 더 늘여, 그 끝을 실린더에서 떨어진 위쪽 안내 A에 넣었어요. 아래의 피스톤과 위의 안내 A, 두 곳이 잡아 주니 막대는 곧게만 오르내려요. "
              "늘인 막대가 있는 자리를 지나려고 연결 막대 아래는 앞뒤 두 갈래로 벌어졌어요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. {H_C} 구멍에 {SK_AX} mm 꼬치 1개를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 끼워 뒤판에 닿게 밀어요.",
        f"{SK_HA} mm 꼬치 1개를 크랭크 원판의 손잡이 기둥 구멍에 끝까지 꽂아요. 원판의 가운데 구멍을 축 꼬치에 끼우고, 앞의 오목한 자리에 2 mm 멈춤 고리를 넣어요.",
        "연결 막대의 큰 구멍을 손잡이 기둥에 끼워요. 네모 덩어리는 앞을 보게 해요. 마개를 끼워 막대 가까이 밀어요. 막대는 아래로 늘어져요.",
        f"피스톤 막대를 틀 뒤에서 끼워요(피스톤은 아래 실린더에, 늘인 끝은 위의 안내 A 벽 사이에). 그대로 틀을 뒤판에 대고 {SK_FR} mm 꼬치 4개를 {', '.join(H_FR_A)} 구멍에 앞에서 꽂아요.",
        f"{SK_FR} mm 꼬치 6개를 {', '.join(H_FR_B)} 구멍에도 앞에서 꽂아요. 틀 앞면과 거의 나란하면 돼요. 피스톤 막대가 위아래로 잘 움직이는지 밀어 봐요.",
        f"앞 갈래를 대고 {SK_XH} mm 꼬치 1개를 아래 구멍, 피스톤 막대의 구멍, 뒤 갈래 차례로 꽂아 뒤 갈래 뒷면까지 밀어요. 앞에 2 mm 멈춤 고리를 끼워요.",
        f"{SK_CR} mm 꼬치 1개를 앞 갈래의 위 구멍, 네모 덩어리, 뒤 갈래 차례로 꽂아 앞 갈래 앞면과 나란하게 밀어요. 이제 두 갈래가 틀의 앞판과 그 뒤의 피스톤 막대를 앞뒤로 끼고 있어요.",
        "앞으로 길게 나온 손잡이 기둥의 끝을 잡고 천천히 돌려요. 연결 막대는 기울고, 늘인 막대의 끝은 두 갈래 사이에 있는 안내 A 속에서 곧게 오르내려요. 앞판의 창으로 들여다봐요.",
    ],
    ask=["안내 A가 없다면 피스톤 막대의 위쪽은 어떻게 움직일까요? 두 곳에서 잡으면 왜 곧아질까요?",
         "연결 막대의 아래쪽을 두 갈래로 벌리지 않고 한 장으로 만들면 어디에서 부딪힐까요?"],
    simplify=[
        "김(증기)은 넣지 않아요. 진짜 기관에서는 김이 피스톤을 밀지만 여기서는 손잡이를 돌려 피스톤을 움직여요.",
        "실린더는 둥근 통 대신 네모 벽이에요. 피스톤은 앞판의 창으로 보여요. 막대가 지나는 누르개(뚜껑의 고리)는 빼고, 피스톤이 아래에서 잡아 주는 일을 맡아요.",
        "손가락이 끼지 않게 틀 앞을 좁은 세로 창이 난 판으로 막았어요. 그 창으로 피스톤, 막대 끝, 뒤 갈래가 보여요. 안내 A의 벽은 앞판 뒤에 붙어 있어서 앞에서는 잘 안 보여요.",
        "뒤의 큰 바퀴(플라이휠)는 작은 원판 하나로 줄였어요. 무거운 바퀴처럼 힘을 모아 두지는 않아요.",
        f"모델(책의 기계를 본뜬 3D 설계)의 크랭크 반지름은 11 mm인데 손잡이가 잘 돌게 {R:g} mm로 키웠어요. 연결 막대는 {L:g} mm라 {BETA_MAX:.0f}도까지 기울어요(모델 12도). 오르내리는 높이는 {STROKE:g} mm예요. 늘인 막대는 핀 위로 {E_UP:g} mm예요.",
        f"크랭크 축은 모델 자리(높이 112 mm)에서 {H_C} 구멍(160 mm)으로 올렸고, 원판 윗부분은 뒤판보다 13 mm 올라가요.",
        "갈래는 모델처럼 앞뒤로 벌렸어요. 앞 갈래에는 창을 내어 늘인 막대가 보이게 했고, 두 갈래는 네모 덩어리와 꼬치로 이어요. 뒤 갈래는 늘인 막대 끝이 지나는 높이에서 넓게 해서 사이에 틈이 안 생기게 했어요.",
        "안내 A는 둥근 구멍 대신 위가 막힌 네모 홈이에요. 막대 끝이 홈 위로 튀어나오지 않아 끼일 데가 없어요. 모델은 오른쪽 기둥의 팔이 안내 A를 받치지만 여기서는 앞판이 받쳐요.",
        "모델에 없는 왼쪽 기둥을 더했어요. 앞판을 양쪽에서 받치고 꼬치를 넓게 꽂으려는 것이에요.",
        "크랭크 핀과 손잡이는 원판과 한 몸인 동그란 기둥이에요. 속에는 꼬치를 심어 튼튼하게 하고, 연결 막대는 마개로 잡아요.",
        f"홈과 막대 사이에 한쪽 {GAP:g} mm 틈이 있어서 막대 끝은 아주 조금 흔들릴 수 있어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "피스톤이나 막대가 뻑뻑하면 홈 안쪽과 옆면의 거친 곳을 사포로 살살 문질러요. 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "돌릴 때는 갈래 사이와 뒤판 가까운 틈에 손가락을 넣지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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


ARM_Z = abs((Z_B0 + Z_B1) / 2 - (Z_S0 + Z_S1) / 2)      # 뒤 갈래 가운데에서 미끄럼 막대 가운데까지(힘이 한쪽 갈래로만 온다고 봄)
def _span(th):
    """미끄럼 막대를 잡는 두 곳(안내 A 벽에 물린 길이의 가운데, 피스톤의 가운데) 사이의 높이"""
    sy = state(th)[1]
    return (GA_Y0 + sy + E_UP) / 2 - (sy - DP - PH / 2)


ARM_Y = min(_span(a) for a in range(0, 360, 5))


def jam_factor(beta):
    """옆 힘이 만드는 마찰(1 N 오르내림 힘에 대해): 두 잡는 곳 + 앞뒤 비틀림"""
    return math.tan(abs(beta) * DEG) * (1.0 + 2.0 * ARM_Z / ARM_Y)


def load_n():
    return (mass_g(slider_local()) + mass_g(rod_local()) + mass_g(fork_local())) * G9 + 1.0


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


Z_GRIP = Z_HEND - 7.5                            # 손잡이를 잡는 가운데


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)               # noqa: E731
    out = [("크랭크 축 꼬치(원판을 50 뉴턴으로 누를 때)", X.skewer(H, (Z_D0 + Z_D1) / 2, d, "외팔"), X.LIM_SK),
           ("손잡이 기둥 밑동(10 뉴턴으로 돌릴 때, 속심은 안 셈)", 10.0 * (Z_GRIP - Z_D1) / tube(H_D, 0.0), X.LIM_X),
           ("손잡이 기둥의 속이 빈 곳 첫 자리(같은 힘)", 10.0 * (Z_GRIP - Z_HA0) / tube(H_D2, K.FIT_D), X.LIM_X),
           ("크랭크 핀 기둥(연결 막대를 50 뉴턴으로 누를 때)", H * ((Z_B0 + Z_B1) / 2 - Z_D1) / tube(H_D, 0.0), X.LIM_X),
           ("가운데 핀(연결 막대를 50 뉴턴으로 누를 때, 뒤 갈래만 받는다고 봄)", X.skewer(H / 2, Z_S0 - (Z_B0 + Z_B1) / 2, d, "외팔"), X.LIM_SK)]
    th = Z_S1 - Z_S0
    # 늘인 막대와 아래 막대: 창을 지나 손가락이 10 N 으로 앞뒤, 옆으로 누를 때
    for nm, arm in (("늘인 막대", E_UP), ("아래 막대", DP)):
        out.append((f"{nm} 앞뒤 굽힘(손가락이 가운데를 10 뉴턴으로 누를 때)", 10.0 * arm / 4 / (ROD_W * th ** 2 / 6), X.LIM_P))
        out.append((f"{nm} 옆 굽힘(같은 힘)", 10.0 * arm / 4 / (th * ROD_W ** 2 / 6), X.LIM_P))
    out.append(("앞 갈래의 창 옆 두 줄기(50 뉴턴으로 당길 때)", H / (2 * (W_F / 2 - WIN_HW) * (Z_FF1 - Z_FF0)), X.LIM_P))
    out.append(("연결 막대(50 뉴턴으로 당길 때 핀 구멍 둘레)", X.KT_HOLE * H / ((W_CR - K.TURN_D) * (Z_B1 - Z_B0)), X.LIM_P))
    span = max(b - a for a, b in zip((CYL_Y0, *TIES), (*TIES, 106.0))) - TIE_H
    wz = (SIDE[0] - SLOT_C) * (Z_F1 - Z_CHN) ** 2 / 6
    out.append(("앞판의 창살(가로살 사이 가운데를 손가락이 10 뉴턴으로 누를 때)", 10.0 * span / 8 / wz, X.LIM_P))
    return out


def pull():
    front = [(x, y, Z_F1) for x in (FR_X0, FR_X1) for y in (K.BASE_TOP + 4, PT)]
    return X.anchor_pull(ped_plan(), pegs_xy(), {"틀의 앞면": front})


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"크랭크 원판": ("W", fat(circ(RD, n=160)), Z_D1),
            "손잡이 기둥": ("W", fat(circ(H_D / 2, (R, 0.0))), Z_HEND),
            "마개": ("W", fat(circ(COL_OD / 2, (R, 0.0))), Z_COL1),
            "뒤 갈래": ("R", fat(back_plan()), Z_B1),
            "크라운": ("R", fat(crown_plan()), Z_FF0),
            "앞 갈래": ("R", fat(fork_plan()), Z_FF1),
            "크라운 꼬치": ("R", fat(circ(K.SKEWER_D / 2, (0.0, Y_CR))), Z_XH0 + SK_CR),
            "피스톤 막대": ("S", fat(slider_plan()), Z_S1),
            "가운데 핀 고리": ("S", fat(circ(K.RING_OD / 2)), Z_FF1 + 2.0),
            "틀 앞판": ("fix", fat(front_plan()), Z_F1),
            "틀 뒤 벽": ("fix", fat(unary_union([cyl_plan(), guide_plan(), ped_plan()])), Z_CHN),   # 실린더 벽, 안내 A 벽, 기둥
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, CC)), -K.BOARD_T + SK_AX),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


# 핀으로 이어진 짝: (핀 이름, (몸, 그 좌표의 핀 자리) 둘). 핀 둘레 반지름 PIN_R 안을 두 몸에서 도려내고 따로 셈
PINNED = [("가운데 핀", ("뒤 갈래", (0.0, 0.0)), ("피스톤 막대", (0.0, 0.0))),
          ("가운데 핀", ("앞 갈래", (0.0, 0.0)), ("피스톤 막대", (0.0, 0.0)))]
WHY_PLAY = "놀음은 0.4 mm 아래라 윤곽 오차 0.3 mm 와 비슷함"


def pinch_skip():
    out = {frozenset(q[1:][i][0] for i in (0, 1)): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for q in PINNED}
    own = "제 핀에 끼운 통과 고리"
    for q in (("뒤 갈래", "손잡이 기둥"), ("뒤 갈래", "마개"), ("뒤 갈래", "가운데 핀 고리"), ("앞 갈래", "가운데 핀 고리")):
        out[frozenset(q)] = own
    return out


def loop_path():
    def fn(t, e):
        _, sy, beta = state(t)
        return {"W": (t, CC), "R": (beta, (0.0, sy)), "S": (0.0, (0.0, sy))}
    return X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (R, 0.0))], same="크랭크 반지름과 막대 길이로 정해지고 뽑기 오차에 안 바뀜")


@lru_cache(None)
def still_solids():
    """안 움직이는 것. 틀은 겹치지 않는 조각으로 나눔(합치면 틀 그대로라 결과는 같고, 손가락 넣어 보기가 빨라짐)"""
    F, xs, ys = frame_asm(), (-50.0, -30.0, -8.0, 8.0, 30.0, 50.0), (-10.0, 57.0, 220.0)
    pieces = [F ^ K.prism(box(a, c, b, d), -5.0, 60.0) for a, b in zip(xs, xs[1:]) for c, d in zip(ys, ys[1:])]
    assert abs(sum(q.volume() for q in pieces) - F.volume()) < 0.01
    return [v for k, v in statics().items() if k != "틀"] + [q for q in pieces if not q.is_empty()]


def solids_for_finger(path, t, e):
    return [*still_solids(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=pinch_skip(), no_play={g: WHY_PLAY for g in "WRS"}, rules=True, confirm=X.no_finger(solids_for_finger))


@lru_cache(None)
def pin_pinch(i):
    _, (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        cut = {a: (all_[a][0], all_[a][1].difference(circ(PIN_R, pa)), all_[a][2]), b: (all_[b][0], all_[b][1].difference(circ(PIN_R, pb)), all_[b][2])}
        # 가림을 만드는 다른 몸들도 함께(셈하는 짝은 핀으로 이어진 둘만)
        return {**all_, **cut}
    P = X.Pinch(bodies, [loop_path()], no_play={g: WHY_PLAY for g in "WRS"}, rules=True, confirm=X.no_finger(solids_for_finger))
    every = P.units
    P.units = lambda: [u for u in every() if {u[3], u[4]} == {a, b}]     # 이 벌은 핀으로 이어진 한 짝만 셈(다른 짝은 nip() 이 셈)
    return P


# ═════════════════ 검사 ═════════════════
def seen():
    def rod_(th):
        sy = state(th)[1]
        return [np.array([x, sy + y, Z_S1 + 0.05]) for x in (-2, 0, 2) for y in np.arange(8.0, E_UP, 3.0)]

    def fork_(th):
        _, sy, beta = state(th)
        rot = lambda x, y: (x * math.cos(beta * DEG) - y * math.sin(beta * DEG), sy + x * math.sin(beta * DEG) + y * math.cos(beta * DEG))   # noqa: E731
        return [np.array([*rot(x, y), Z_FF1 + 0.05]) for x in (-8.0, 8.0) for y in np.arange(14.0, 45.0, 5.0)]

    def guide_(th):
        return [np.array([x, y, Z_F1 + 0.05]) for x in (-7.4, -4.6, 4.6, 7.4) for y in np.arange(GA_Y0 + 2.0, SLOT_Y1, 3.0)]

    def piston_(th):
        sy = state(th)[1]
        return [np.array([x, sy - DP - PH / 2 + y, Z_S1 + 0.05]) for x in np.arange(-10.5, 11.0, 3.0) for y in (-2.0, 0.0, 2.0)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((2.4, 2.1, 4.5), (0.05, 1.65, 0.0), (0.0, 95.0, 18.0), 50.0)
    return X.seen({"늘인 막대": rod_, "앞 갈래": fork_, "안내 A가 붙은 앞판 자리": guide_, "피스톤": piston_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_FR))
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위", holes_ok and ped_plan().bounds[1] >= K.BASE_TOP and all(ped_plan().contains(K.fit_hole(*c).buffer(2.0)) for c in pegs_xy()),
             f"크랭크 축 {H_C}, 틀 {', '.join(H_FR)}. 틀 밑은 바닥판 윗면 {K.BASE_TOP:g}, 원판 위 끝 {CC[1] + RD:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    # 요점: 두 곳에서 잡혀 곧게
    fine = np.arange(0.0, 360.0, 1.0)
    st = [state(a) for a in fine]
    sys_ = [s for _, s, _ in st]
    end = [pol(L, 90 + b, (0.0, s)) for _, s, b in st]
    link = max(math.dist(q, p) for q, (p, _, _) in zip(end, st))
    stroke = max(sys_) - min(sys_)
    px = [p[0] - CC[0] for p, _, _ in st]
    rows.add("요점: 크랭크 핀은 좌우로 오가는데 피스톤 막대는 곧게만 오르내림, 오르내림이 크랭크 지름", abs(stroke - 2 * R) < 0.01 and max(px) - min(px) > 2 * R - 0.01 and link < 1e-6,
             f"크랭크 핀 좌우 {max(px) - min(px):.1f} mm, 막대 좌우 0 mm(한쪽 틈 {GAP:g}), 오르내림 {stroke:.1f} mm, 연결 막대 기울기 {BETA_MAX:.1f}도까지(원본 12.1)")
    rows.add("요점: 늘인 막대 끝이 실린더에서 떨어진 안내 A에 늘 10 mm 넘게 물림, 위 끝에 안 닿음, 피스톤은 늘 실린더 안",
             SY_LO + E_UP >= GA_Y0 + 10 and SY_HI + E_UP <= SLOT_Y1 - 0.4 and GA_Y0 >= CYL_Y1 + 5 and SY_LO - DP - PH >= CYL_Y0 + 0.4 and SY_HI - DP <= CYL_Y1 - 0.5 and ARM_Y >= 25,
             f"늘인 막대 위 끝 {SY_LO + E_UP:g}에서 {SY_HI + E_UP:g}(안내 A {GA_Y0:g}에서 {SLOT_Y1:g}), 실린더 위 끝 {CYL_Y1:g}과 안내 A 사이 {GA_Y0 - CYL_Y1:g} mm, 피스톤 {SY_LO - DP - PH:g}에서 {SY_HI - DP:g}(실린더 {CYL_Y0:g}에서 {CYL_Y1:g}), 두 잡는 곳 높이 차 {ARM_Y:.0f} mm 넘음")
    op = openings()
    rows.add("앞판의 창으로 손가락이 못 들어감: 창마다 들어갈 수 있는 손가락 지름이 가는 손가락(지름 10에서 0.3 눌림)보다 작음",
             max(op) < 9.7 and Z_CHN - Z_S1 >= 0.29 and SY_HI + E_UP < SLOT_Y1,
             f"창 {len(op)}개, 가장 굵게 들어가는 지름 {max(op):.1f} mm(필요 9.7 아래). 앞판은 피스톤 막대 앞 {Z_CHN - Z_S1:g} mm")
    under = min(affinity.translate(affinity.rotate(crown_plan(), state(a)[2], origin=(0, 0)), 0.0, state(a)[1]).bounds[1] for a in fine) - PT
    post = CC[1] - R - COL_OD / 2 - PT
    rows.add("앞판 위 끝과 위에서 다니는 크라운, 손잡이 기둥 사이가 늘 손가락이 눌리지 않을 만큼 뜸", under >= 12.5 and post >= 16,
             f"크라운 아래 끝과 {under:.1f} mm, 손잡이 마개 자리와 {post:.1f} mm 넘게")
    top = []
    for th in fine:
        _, sy, beta = state(th)
        rz = affinity.translate(affinity.rotate(crown_plan(), beta, origin=(0, 0)), 0.0, sy)
        top.append(rz.distance(affinity.translate(slider_plan(), 0.0, sy)))
    crown_guide = min(affinity.translate(affinity.rotate(crown_plan(), state(a)[2], origin=(0, 0)), 0.0, state(a)[1]).distance(guide_plan()) for a in fine)
    z_ok = Z_B1 < Z_S0 and Z_S1 < Z_CHN and Z_F0 > Z_B1 and Z_F1 < Z_FF0
    both = max(affinity.translate(affinity.rotate(back_plan(), state(a)[2], origin=(0, 0)), 0.0, state(a)[1]).intersection(box(-ROD_W / 2, state(a)[1] + 8.0, ROD_W / 2, state(a)[1] + E_UP)).area for a in fine)
    rows.add("요점: 늘인 막대가 두 갈래 사이를 지나감(갈래가 아니면 부딪힘), 크라운은 막대 끝과 안내 A에 안 닿음", z_ok and min(top) >= 1.5 and crown_guide >= 2.0 and both > 100,
             f"앞뒤 차례: 뒤 갈래 {Z_B0:g}에서 {Z_B1:g}, 막대 {Z_S0:g}에서 {Z_S1:g}, 앞판 {Z_CHN:g}에서 {Z_F1:g}, 앞 갈래 {Z_FF0:g}에서 {Z_FF1:g}. 앞에서 볼 때 뒤 갈래와 늘인 막대가 겹치는 넓이 최대 {both:.0f} 제곱 mm(한 장이면 부딪힘), 크라운과 막대 끝 틈 {min(top):.1f} mm, 크라운과 안내 A 틈 {crown_guide:.1f} mm")
    front_most = max(Z_FF1 + 2.0, Z_XH0 + SK_XH, Z_CR0 + SK_CR)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞", R >= 18 and Z_HEND >= front_most + 15, f"반지름 {R:g} mm, 가장 앞으로 나온 다른 것({front_most:g})보다 {Z_HEND - front_most:.1f} mm 앞")
    S0 = statics()

    def others(th):
        m = movers(th)
        flat = disk_flat().rotate((0, 0, th)).translate((CC[0], CC[1], 0))
        return {**{k: v for k, v in S0.items() if k != "바닥판"}, **{k: v for k, v in m.items() if k not in ("손잡이 꼬치", "크랭크 원판")}, "원판(기둥 뺌)": flat}
    P_list = [float(a) for a in range(0, 360, 45)]
    fg = min(X.finger_gap(state(a)[0], H_D2 / 2, Z_HEND, others(a)) for a in P_list)
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐(한 바퀴 8자세)", fg[0] >= X.FING_NEED, f"가장 가까운 거리 {fg[0]:.1f} mm({fg[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    rows.add("홈이 안 잠김: 옆 힘과 앞뒤 비틀림의 마찰을 넣어 잠기는 마찰 계수가 0.847 넘음", mu_lock() >= X.LOCK_NEED,
             f"잠기기 시작하는 마찰 계수 {mu_lock():.2f}(기울기 {BETA_MAX:.1f}도, 앞뒤 어긋남 {ARM_Z:.1f} mm, 두 잡는 곳 높이 차 {ARM_Y:.0f} mm)")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 갈래, 크라운, 원판, 막대, 앞판과 벽, 바닥판")
    for i, (pin_, (a_, _), (b_, _)) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[pj[i]]]), f"손가락 끼임, {pin_}으로 이어진 {a_}와 {b_}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S = statics()
    m0, m9 = movers(0.0), movers(90.0)
    stop = {"막대가 앞으로": X.first_stop(m9["미끄럼 막대"], [S["틀"], m9["앞 갈래"]], (0, 0, 1)), "막대가 뒤로": X.first_stop(m9["미끄럼 막대"], [m9["연결 막대"]], (0, 0, -1)),
            "원판이 앞으로": X.first_stop(m0["크랭크 원판"], [S["축 앞 고리"]], (0, 0, 1)), "원판이 뒤로": X.first_stop(m0["크랭크 원판"], [S["축 뒤 고리"]], (0, 0, -1)),
            "연결 막대가 앞으로": X.first_stop(m0["연결 막대"], [m0["마개"]], (0, 0, 1)), "앞 갈래가 앞으로": X.first_stop(m9["앞 갈래"], [m9["가운데 핀 고리"]], (0, 0, 1))}
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 0.8 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    # 두 곳에서 잡는지: 위 안내 A 만, 아래 실린더만 따로
    upper = frame_asm() ^ K.prism(guide_plan(), Z_F0, Z_CHN)
    lower = frame_asm() ^ K.prism(cyl_plan(), Z_F0, Z_CHN)
    two = {f"{nm} {d}": X.first_stop(m9["미끄럼 막대"], [sol], (s, 0, 0)) for nm, sol in (("안내 A", upper), ("실린더", lower)) for d, s in (("왼쪽", -1), ("오른쪽", 1))}
    rows.add("요점: 막대가 아래 실린더와 위 안내 A 두 곳에서 따로 좌우가 막힘", all(w > 0.05 and t < 0.5 for t, w in two.values()), ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in two.items()))
    z = (0, 0, 1)
    a = movers(ASM)
    # 손에 들고: 미끄럼 막대를 틀 뒤에서 끼움
    sub = X.assembly([S["틀"]], [("미끄럼 막대", a["미끄럼 막대"], (0, 0, -1), 20)])
    todo = [("축 꼬치", S["축 꼬치"], z, 25), ("축 뒤 고리", S["축 뒤 고리"], z, 25), ("원판과 손잡이 속심", a["크랭크 원판"] + a["손잡이 꼬치"], z, 70),
            ("축 앞 고리", S["축 앞 고리"], z, 45), ("연결 막대", a["연결 막대"], z, 60), ("마개", a["마개"], z, 50),
            ("틀과 미끄럼 막대", S["틀"] + a["미끄럼 막대"], z, 45), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 35) for h in H_FR),
            ("앞 갈래", a["앞 갈래"], z, 30), ("가운데 핀 꼬치", a["가운데 핀 꼬치"], z, 35), ("가운데 핀 고리", a["가운데 핀 고리"], z, 25), ("크라운 꼬치", a["크라운 꼬치"], z, 35)]
    od = sub + X.assembly([S["뒤판"], S["바닥판"]], todo)
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"축": SK_AX - K.BOARD_T, "틀": SK_FR - K.BOARD_T, "손잡이 기둥": Z_HEND, "갈래": Z_XH0 + SK_XH}
    rows.add("꼬치 길이 5 mm 단위, 뒤판 앞 60 mm 이내, 꼬치 끝이 다음 층에 안 걸림",
             all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(proud.values()) <= 60 and SK_AX - K.BOARD_T <= Z_D1 and Z_XH0 + SK_XH >= Z_FF1 + 2.0,
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v:g} mm" for k, v in proud.items()))
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used = sorted((int(a_), int(b)) for t_ in [T[0].split("다듬어요.")[1], *T[1:]] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and named == {H_C, *H_FR}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#cbd5e1", "#475569"), "원판": ("#fdba74", "#9a3412"), "막대": ("#fde047", "#854d0e"), "뒤": ("#bfdbfe", "#1e40af"), "앞": ("#60a5fa", "#1e3a8a")}


def front(th):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    P, sy, beta = state(th)
    mv = lambda g: affinity.translate(g, 0.0, sy)                              # noqa: E731
    rd = lambda g: affinity.translate(affinity.rotate(g, beta, origin=(0, 0)), 0.0, sy)   # noqa: E731
    return {"원판": affinity.translate(affinity.rotate(circ(RD, n=160).difference(K.turn_hole()), th, origin=(0, 0)), *CC),
            "뒤": rd(back_plan()), "틀": front_plan().difference(peg_holes()), "막대": mv(slider_plan().difference(K.fit_hole())),
            "앞": rd(fork_plan())}


def draw_assembly():
    f = K.Fig(1300, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "늘인 피스톤 막대의 끝은 위의 안내 A, 아래의 피스톤은 실린더가 잡아 줘요. 연결 막대는 두 갈래로 벌어져 막대를 비켜 가요(그림의 앞판은 비쳐 보이게 그렸어요)", "s", "start", px=True)
    s = 4.2
    f.at(370, 840, s)
    f.board(cols=("E", "Q"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = 30.0
    g = front(th)
    P, sy, beta = state(th)
    for k in ("원판", "뒤", "막대", "틀", "앞"):
        f.path(g[k], *COL[k], 1.0, 0.6 if k == "틀" else 0.92)     # 앞판은 반투명하게: 뒤의 막대와 뒤 갈래가 보이게
    f.path(guide_plan(), "none", "#475569", 1.2)                # 앞판 뒤의 안내 A 벽
    f.path(cyl_plan(), "none", "#475569", 1.2)
    f.skewer_end(*CC, name=H_C)
    for h in H_FR:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x + (-8.0 if x < 0 else 9.0), y - 1.2, h, "hn")
    f.skewer_end(*P, name="")
    f.skewer_end(0.0, sy, name="")
    c = pol(Y_CR, 90 + beta, (0.0, sy))
    f.skewer_end(*c, name="")
    f.arc_arrow(CC[0], CC[1], 30.0, 50, 130)
    f.line(-30.0, sy - 14, -30.0, sy + 14, "arr", True, True)
    f.label(P[0] + 1, P[1] + 1, 52, 165, "손잡이(크랭크 핀)", "start")
    f.label(CC[0] - 18, CC[1] - 8, -53, 154, "크랭크 원판", "end")
    f.label(c[0] - 6, c[1], -53, 130, "크라운(네모 덩어리)", "end")
    f.label(1.0, sy + E_UP - 2, 56, 104, "늘인 피스톤 막대 끝", "start")
    f.label(7.0, 80.0, 56, 84, "안내 A(뒤의 벽)", "start")
    f.label(*pol(62, 90 + beta, (8.0, sy)), 56, 132, "앞 갈래(뒤에도 갈래)", "start")
    f.label(-2.0, sy, -53, 100, "가운데 핀", "end")
    f.label(-9.0, sy - DP - 4, -53, 48, "피스톤", "end")
    f.label(-9.0, 72.0, -49, 74, "틀 앞판(창살)", "end")
    f.label(-BORE_HW - 1.5, 16.0, -49, 25, "실린더(뒤의 벽)", "end")
    f.label(FR_X1 - 6, 45.0, 56, 45, "기둥", "start")
    # 옆에서 본 앞뒤 차례
    f.text(860, 90, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 6.2
    rows_ = [("크랭크 축", (-6, -6 + SK_AX), [(-6, 0, "뒤판"), (0, 2, "고리"), (Z_D0, Z_D1 - CB_H, "원판"), (Z_D1 - CB_H, Z_D1, "고리")], 150),
             ("손잡이 기둥", (Z_HA0, Z_HEND), [(Z_D0, Z_D1, "원판"), (Z_B0, Z_B1, "뒤 갈래"), (Z_COL0, Z_COL1, "마개"), (Z_COL1, Z_HEND, "손잡이(속에 꼬치)")], 260),
             ("가운데 핀", (Z_XH0, Z_XH0 + SK_XH), [(Z_B0, Z_B1, "뒤 갈래"), (Z_S0, Z_S1, "피스톤 막대"), (Z_FF0, Z_FF1, "앞 갈래"), (Z_FF1, Z_FF1 + 2, "고리")], 370),
             ("갈래 꼬치", (Z_CR0, Z_CR0 + SK_CR), [(Z_B0, Z_B1, "뒤 갈래"), (Z_B1, Z_FF0, "크라운"), (Z_FF0, Z_FF1, "앞 갈래")], 480)]
    for nm, ln, seg, y in rows_:
        f.raw(f'<text x="860" y="{y - 26}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        x0 = 910
        f.raw(f'<rect x="{x0 + ln[0] * k:.1f}" y="{y - 3}" width="{(ln[1] - ln[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 28 if i % 2 == 0 else y + 41
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    f.text(860, 580, f"손잡이를 한 바퀴 돌리면 피스톤이 {STROKE:g} mm 올라갔다 내려와요", "s", "start", px=True)
    f.text(860, 605, f"꼬치: {CUT_TXT}", "s", "start", px=True)
    f.text(860, 630, "멈춤 고리: 2 mm 3개", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1200, 820)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (180, 370, 3.0), "slider": (400, 370, 3.6), "rod": (540, 370, 3.8), "fork": (690, 370, 3.8), "crank": (880, 370, 4.0), "collar": (1090, 370, 4.5)}
    more = {"frame": [f"안내 홈 폭 {2 * CH_HALF:g}", f"실린더 폭 {2 * BORE_HW:g}"], "slider": [f"막대 폭 {ROD_W:g}", f"피스톤 폭 {PW:g}"], "rod": [f"두 핀 사이 {L:g}"],
            "fork": [f"창 폭 {2 * WIN_HW:g}"], "crank": [f"기둥은 가운데에서 {R:g}", f"기둥 굵기 {H_D:g}"], "collar": [f"안 구멍 {H_FIT:g}"]}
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
    K.notes(g, 720, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 3개.",
                     "더 살 것은 없어요. 뽑을 부품은 하나씩 여섯 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    P, sy, beta = state(ASM)
    fr, sl, ff, dk, rd = q["틀"], q["막대"], q["앞"], q["원판"], q["뒤"]
    dkh = dk.difference(K.fit_hole(*P))
    steps = [
        dict(cap=T[0], sk=[H_C]),
        dict(cap=T[1], new=[dkh], sk_old=[H_C]),
        dict(cap=T[2], new=[rd], old=[dkh], sk_old=[H_C]),
        dict(cap=T[3], new=[sl, fr], old=[dk, rd], sk=H_FR_A, sk_old=[H_C]),
        dict(cap=T[4], old=[dk, rd, sl, fr], sk=H_FR_B, sk_old=[H_C, *H_FR_A]),
        dict(cap=T[5], new=[ff], old=[dk, rd, sl, fr], sk_old=H_FR),
        dict(cap=T[6], old=[dk, rd, sl, fr, ff], sk_old=H_FR),
        dict(cap=T[7], old=[dk, rd, sl, fr, ff], sk_old=H_FR, spin=[(CC[0], CC[1], 12.0, 30, 150)], arrows=[(-18, sy - 4, -18, sy + 24)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("F", "P"), rows=(1, 15), per_row=4, pw=300,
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
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[sk_(SK_AX, H_C, S["축 꼬치"]), rg(2, S["축 뒤 고리"])]),
        dict(text=T[1], add=[sk_(SK_HA, "손잡이 기둥", m["손잡이 꼬치"]), pr("crank", m["크랭크 원판"]), rg(2, S["축 앞 고리"])]),
        dict(text=T[2], add=[pr("rod", m["연결 막대"]), pr("collar", m["마개"])]),
        dict(text=T[3], add=[pr("frame", S["틀"]), pr("slider", m["미끄럼 막대"]), *[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR_A]]),
        dict(text=T[4], add=[sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR_B]),
        dict(text=T[5], add=[pr("fork", m["앞 갈래"]), sk_(SK_XH, "가운데 핀", m["가운데 핀 꼬치"]), rg(2, m["가운데 핀 고리"])]),
        dict(text=T[6], add=[sk_(SK_CR, "크라운", m["크라운 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
