# 348 축 한 바퀴에 두 번 왕복 — 출력만으로 만들기
# 요점: 홈 원판을 한 바퀴 돌리면, 홈 속의 굴림쇠를 핀으로 이은 연결 막대의 위 끝(바늘대)이 두 번 오르내린다.
# 책은 직각 홈 둘에 미끄럼쇠 둘이지만, 미끄럼쇠는 마찰 0.68 에서 잠기고(셈), 굴림쇠 둘은 홈이 엇갈리는 곳에서 옆 홈으로 빠진다.
# 그래서 지름 14 굴림쇠 셋을 60도씩 엇갈린 홈 셋에 넣었다(세 핀은 반지름 14 동그라미 위라 셋 다 곧은 홈을 따라 움직임).
# 원판은 받침판의 둥근 굴대(지름 30)에서 돈다. 홈은 좁은 틈만 난 덮개로 덮고, 테두리를 잡고 돌린다.
# 원본(src/mm507/models/m348.ts, docs/mm507-sheets/348.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 원판 각 th 는 홈 1 의 방향(반시계가 +, 0도는 오른쪽).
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
import checks_plate as XP  # noqa: E402

NO = 348
NAME = "축 한 바퀴에 두 번 왕복"
MODEL = "m348"
DEG = math.pi / 180

# ═════════════════ 자리와 치수 ═════════════════
CC = (0.0, 63.0)                                       # 원판 가운데(바닥판과 테두리 사이 11 mm)
r = 14.0                                               # 연결 막대의 가운데 점이 도는 반지름
D = 2 * r                                              # 바늘대가 오르내리는 높이
LR = 80.0                                              # 바늘대 핀에서 세 핀의 가운데까지
THETA0 = 30.0                                          # 조립과 그림의 자세
PSI = (0.0, 120.0, 240.0)                              # 세 핀이 가운데 점 둘레에 놓인 각(위에서부터 반시계)
SLOTS = (0.0, 60.0, 120.0)                             # 원판의 홈 방향

RD = 44.0                                              # 원판 반지름
KN_N, KN_R, KN_OUT = 36, 1.5, 0.6                      # 테두리의 얕은 홈(손가락이 안 미끄러지게)
POST_R, CONE = 15.0, 3.0                               # 굴대 반지름, 앞 턱(45도 원뿔)
JGAP = 0.25                                            # 굴대 둘레 틈
PIN_AT = 28.0                                          # 원판 네 겹을 꿰는 꼬치 4개의 반지름
PIN_DEG = (30.0, 150.0, 210.0, 330.0)
RW = 14.0                                              # 굴림쇠 지름
GW = RW + 0.5                                          # 홈 폭
GEND = D + 0.25                                        # 홈 끝 동그라미의 가운데
SLIT = 6.0                                             # 덮개와 안내 판의 좁은 틈(지름 10 손가락이 못 듦)
SLIT_HL = D + 0.2                                      # 덮개 틈의 끝 동그라미 가운데
ZONE = GW / 2 * (1 + math.cos(60 * DEG)) / math.sin(60 * DEG)      # 다른 홈이 벽을 끊는 거리(가운데에서)

ROD_W = 12.0
BTN_R = 7.0

# 안내 판
G_HW, G_Y0, G_Y1 = 46.0, 111.0, 169.0
POST_X = (24.0, 46.0)                                  # 안내 판 뒤의 다리 둘(판과 한 몸, 뒤판에 닿음)
TY_LO, TY_HI = CC[1] + LR - r, CC[1] + LR + r

H_BASE = ["D1", "E1", "Q1", "R1", "D5", "R5", "D9", "E9", "Q9", "R9"]
H_GUIDE = ["G11", "G13", "G15", "H11", "H13", "H15", "N11", "N13", "N15", "O11", "O13", "O15"]

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_B = 3.0                                              # 받침판 두께
Z_PAD = 9.0                                            # 받침판 꼬치 둘레 두께(꼬치 끝이 나란)
Z_C0, Z_C1 = 5.4, 8.4                                  # 굴대 턱의 원뿔
Z_H0, Z_H1 = 3.2, 8.6                                  # 뒤 고리 반쪽
Z_G0, Z_FL, Z_G1 = 8.6, 10.6, 16.6                     # 홈 원판(바닥 2, 홈 6)
Z_CV1 = 19.1                                           # 덮개 앞면
Z_S0, Z_S1 = 10.8, 16.4                                # 굴림쇠
Z_R0, Z_R1 = 19.5, 25.8                                # 연결 막대
Z_P0, Z_P1 = 11.6, 15.6                                # 안내 판(굴림쇠와 같은 깊이라 막대가 앞뒤로 안 비틀림)
Z_NR0, Z_NR1 = 9.4, 11.4                               # 바늘대 뒤 고리
Z_BT0, Z_BT1 = 25.9, 29.4                              # 바늘대 단추

SK_S, SK_M, SK_L = 15, 20, 25
Z_CPIN = Z_CV1 - SK_S                                  # 원판 꼬치 뒤 끝 4.1
Z_SPIN = Z_R1 - SK_S                                   # 굴림쇠 핀 뒤 끝 10.8
Z_NPIN = 9.4                                           # 바늘대 핀 뒤 끝
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def pol(rr, a, c=(0.0, 0.0)):
    return (c[0] + rr * math.cos(a * DEG), c[1] + rr * math.sin(a * DEG))


def circ(rr, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(rr, n // 4)


def cyl(rr, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(rr, c, n), z0, z1)


def rounded(x0, y0, x1, y1, rr=1.5):
    return box(x0 + rr, y0 + rr, x1 - rr, y1 - rr).buffer(rr, 16)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(th):
    """원판 각 th(도) → (세 핀, 바늘대 핀 높이, 연결 막대 기울기 도: 반시계가 +)"""
    a = th * DEG
    beta = math.atan2(r * math.sin(2 * a), LR + r * math.cos(2 * a))
    mu = 2 * a - math.pi / 2 - beta
    M = (CC[0] + r * math.cos(mu), CC[1] + r * math.sin(mu))
    P = [(M[0] + r * math.cos(math.pi / 2 + beta + q * DEG), M[1] + r * math.sin(math.pi / 2 + beta + q * DEG)) for q in PSI]
    return P, M[1] + LR * math.cos(beta), beta / DEG


def slot_pos(th):
    """홈을 따라 잰 세 핀의 자리(원판 가운데에서)"""
    P = state(th)[0]
    return [(p[0] - CC[0]) * math.cos((th + a) * DEG) + (p[1] - CC[1]) * math.sin((th + a) * DEG) for p, a in zip(P, SLOTS)]


BETA_MAX = math.asin(r / LR) / DEG
POSES = [float(a) for a in range(0, 360, 15)]


# ═════════════════ 평면 윤곽(원판 좌표: 가운데가 원점, 홈 1 이 +x) ═════════════════
def disk_outline():
    notch = unary_union([circ(KN_R, pol(RD + KN_OUT, 5 + 360 / KN_N * i), 24) for i in range(KN_N)])
    return circ(RD, n=240).difference(notch)


def cpins():
    return [pol(PIN_AT, a) for a in PIN_DEG]


def pin_holes():
    return unary_union([K.fit_hole(*c) for c in cpins()])


def across(w, end):
    """홈 셋을 합친 모양(폭 w, 끝 동그라미 가운데 end)"""
    return unary_union([rot(K.stadium((-end, 0), (end, 0), w), a) for a in SLOTS])


def groove():
    return across(GW, GEND)


def slits():
    return across(SLIT, SLIT_HL)


def cover_marks():
    """덮개의 오목한 표시: 홈 1 쪽 끝에 점 하나, 홈 2 에 점 둘, 홈 3 에 점 셋, 돌린 바퀴를 세는 세모"""
    dots = [circ(1.8, pol(39.0, a + d)) for a, n in ((0, 1), (60, 2), (120, 3)) for d in ((0,), (-5, 5), (-9, 0, 9))[n - 1]]
    tri = Polygon([pol(41.0, 270), pol(33.0, 263), pol(33.0, 277)])
    return unary_union([*dots, tri])


def roller_outline():
    return circ(RW / 2, n=96)


def roller_plan():
    return roller_outline().difference(K.turn_hole())


def rod_pts():
    """연결 막대의 구멍(바늘대 핀이 원점): 바늘대 핀, 세 핀"""
    return [(0.0, 0.0)] + [(-r * math.sin(q * DEG), -LR + r * math.cos(q * DEG)) for q in PSI]


def rod_outline():
    T, *P = rod_pts()
    M = (0.0, -LR)
    return unary_union([K.stadium(T, P[0], ROD_W), *(K.stadium(M, p, ROD_W) for p in P), *(circ(6.5, p) for p in [T, *P]), circ(8.0, M)])


def rod_plan():
    return rod_outline().difference(unary_union([K.fit_hole(*p) for p in rod_pts()]))


def guide_outline():
    return rounded(-G_HW, G_Y0, G_HW, G_Y1, 3.0)


def guide_slit():
    return K.stadium((0.0, TY_LO), (0.0, TY_HI), SLIT)


def guide_pegs():
    return [K.hole(h) for h in H_GUIDE]


def base_pegs():
    return [K.hole(h) for h in H_BASE]


def guide_marks():
    """바늘대 단추가 가장 높을 때와 낮을 때의 눈금"""
    return unary_union([box(9.0, y - 0.8, 20.0, y + 0.8) for y in (TY_LO, TY_HI)] + [box(-20.0, y - 0.8, -9.0, y + 0.8) for y in (TY_LO, TY_HI)])


def guide_plan():
    return guide_outline().difference(unary_union([guide_slit(), guide_marks(), *(K.fit_hole(*c) for c in guide_pegs())]))      # 눈금은 뚫린 가는 틈


def post_plan(s):
    """안내 판 받침대(s = 왼쪽 -1, 오른쪽 1)"""
    g = rounded(*((POST_X[0], G_Y0, POST_X[1], G_Y1) if s > 0 else (-POST_X[1], G_Y0, -POST_X[0], G_Y1)), 3.0)
    return g.difference(unary_union([K.fit_hole(*c) for c in guide_pegs() if c[0] * s > 0]))


def base_rect():
    return rounded(-76.0, 14.0, 76.0, 106.0, 4.0)


def pads():
    corner = [rounded(x0, y0, x0 + 22.0, y0 + 12.0, 4.0) for x0 in (-76.0, 54.0) for y0 in (14.0, 94.0)]
    return unary_union(corner + [rounded(x0, 54.0, x0 + 12.0, 66.0, 3.0) for x0 in (-76.0, 64.0)])


# ═════════════════ 입체(조립 좌표) ═════════════════
@lru_cache(None)
def base_asm():
    """받침판 + 굴대(앞 턱은 45도 원뿔) + 귀퉁이 두꺼운 곳"""
    holes = unary_union([K.fit_hole(*c) for c in base_pegs()])
    m = K.prism(base_rect().difference(holes), 0.0, Z_B)
    m += K.prism(pads().intersection(base_rect()).difference(holes), Z_B - 0.01, Z_PAD)
    post = turned([(0.0, Z_B - 0.5), (POST_R, Z_B - 0.5), (POST_R, Z_C0), (POST_R + CONE, Z_C1), (0.0, Z_C1)])
    return m + post.translate((CC[0], CC[1], 0))


def turned(prof):
    """(반지름, 앞뒤) 윤곽을 z 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(K.CM.cross_section(Polygon(prof)), 160)


def _ring_bore():
    a, b = POST_R + JGAP, POST_R + JGAP + CONE
    return turned([(0.0, Z_H0 - 1), (a, Z_H0 - 1), (a, Z_C0), (b, Z_C1), (b, Z_H1 + 1), (0.0, Z_H1 + 1)])


@lru_cache(None)
def half_local():
    """뒤 고리 위 반쪽(원판 좌표). 아래 반쪽은 180도 돌린 같은 것"""
    plan = disk_outline().difference(pin_holes()).intersection(box(-60, 0.1, 60, 60))
    return K.prism(plan, Z_H0, Z_H1) - _ring_bore()


@lru_cache(None)
def groove_local():
    m = K.prism(disk_outline().difference(pin_holes()), Z_G0, Z_G1)
    return m - K.prism(groove(), Z_FL, Z_G1 + 1)


@lru_cache(None)
def cover_local():
    m = K.prism(disk_outline().difference(unary_union([pin_holes(), slits()])), Z_G1, Z_CV1)
    return m - K.prism(cover_marks(), Z_CV1 - 0.8, Z_CV1 + 1)


@lru_cache(None)
def roller_local():
    return K.prism(roller_plan(), Z_S0, Z_S1)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), Z_R0, Z_R1)


@lru_cache(None)
def button_local():
    return K.prism(circ(BTN_R, n=96).difference(K.fit_hole()), Z_BT0, Z_BT1)


@lru_cache(None)
def guide_asm():
    return K.prism(guide_plan(), Z_P0, Z_P1) + K.prism(unary_union([post_plan(-1), post_plan(1)]), 0.0, Z_P0 + 0.01)


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    pegs = base_pegs() + guide_pegs()
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in pegs])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침판": base_asm(), "안내 판": guide_asm()}
    for h, c in zip(H_BASE, base_pegs()):
        d[f"받침 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_S)
    for h, c in zip(H_GUIDE, guide_pegs()):
        d[f"안내 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_M)
    return d


def movers(th):
    P, ty, beta = state(th)
    turn = lambda m: m.rotate((0, 0, th)).translate((CC[0], CC[1], 0))                  # noqa: E731
    out = {"뒤 고리 위 반쪽": turn(half_local()), "뒤 고리 아래 반쪽": turn(half_local().rotate((0, 0, 180))),
           "홈 원판": turn(groove_local()), "덮개": turn(cover_local())}
    for i, c in enumerate(cpins()):
        out[f"원판 꼬치 {i + 1}"] = turn(sk(c, Z_CPIN, Z_CPIN + SK_S))
    for i, p in enumerate(P, 1):
        out[f"굴림쇠 {i}"] = roller_local().translate((p[0], p[1], 0))
        out[f"굴림쇠 핀 {i}"] = sk(p, Z_SPIN, Z_SPIN + SK_S)
    out["연결 막대"] = rod_local().rotate((0, 0, beta)).translate((0.0, ty, 0))
    out["바늘대 단추"] = button_local().translate((0.0, ty, 0))
    out["바늘대 핀"] = sk((0.0, ty), Z_NPIN, Z_NPIN + SK_M)
    out["바늘대 뒤 고리"] = ring((0.0, ty), Z_NR0, Z_NR1 - Z_NR0)
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="348-base.stl", label="받침판(둥근 굴대와 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="348-half.stl", label="원판 뒤 고리 반쪽", count=2, make=lambda: flat_make(half_local()), pose="비스듬히 파인 쪽이 위로 가게 눕혀 뽑아요(서포트 없이)"),
    dict(file="348-disk.stl", label="홈 원판(홈 세 줄)", count=1, make=lambda: flat_make(groove_local()), pose="홈이 위로 가게 눕혀 뽑아요(서포트 없이). 어두운 색이 좋아요"),
    dict(file="348-cover.stl", label="원판 덮개(틈 세 줄)", count=1, make=lambda: flat_make(cover_local()), pose="점 표시가 위로 가게 눕혀 뽑아요(서포트 없이). 밝은 색이 좋아요"),
    dict(file="348-roller.stl", label="굴림쇠", count=3, make=lambda: flat_make(roller_local()), pose="눕혀 뽑아요(서포트 없이)"),
    dict(file="348-rod.stl", label="연결 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀 뽑아요(서포트 없이). 눈에 띄는 색이 좋아요"),
    dict(file="348-button.stl", label="바늘대 단추", count=1, make=lambda: flat_make(button_local()), pose="둥근 홈이 위로 가게 눕혀 뽑아요(서포트 없이)"),
    dict(file="348-guide.stl", label="안내 판(뒤의 다리와 한 몸)", count=1, make=lambda: flat_make(guide_asm().rotate((180, 0, 0))), pose="눈금 있는 앞면을 바닥에 놓고 다리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_S, count=len(H_BASE), use="받침판을 뒤판에", at=list(H_BASE)),
    dict(len=SK_S, count=4, use="원판 네 겹 꿰기", at=["원판"]),
    dict(len=SK_S, count=3, use="굴림쇠 핀", at=["연결 막대"]),
    dict(len=SK_M, count=1, use="바늘대 핀", at=["안내 판"]),
    dict(len=SK_M, count=len(H_GUIDE), use="안내 판을 뒤판에", at=list(H_GUIDE)),
]
RINGS = {2: 1}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="원판의 테두리를 잡고 돌리면, 홈 속의 굴림쇠 셋이 저마다 제 홈을 따라 왔다 갔다 해요. 세 굴림쇠를 이은 막대의 가운데는 원판보다 두 배 빠르게 작은 동그라미를 그려서, "
              "원판이 한 바퀴 도는 동안 막대 위 끝의 바늘대 단추는 두 번 올라갔다 내려와요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 받침판을 뒤판에 대고 {SK_S} mm 꼬치 {len(H_BASE)}개를 {', '.join(H_BASE)} 구멍에 끝이 받침판 두꺼운 곳 앞면과 나란해질 때까지 꽂아요.",
        "뒤판을 눕혀 놓고 해요. 원판 뒤 고리 반쪽 2개를 위와 아래에서 굴대에 끼워 맞대요. 비스듬히 파인 쪽이 앞이에요. 그 위에 홈 원판을 홈이 앞으로 오게 네 구멍을 맞춰 얹어요.",
        f"홈 세 줄에 굴림쇠를 하나씩, 서로 다른 홈에 넣고 덮개를 점 표시가 앞으로 오게 덮어요. {SK_S} mm 꼬치 4개를 네 구멍에 앞에서 밀어 덮개 앞면과 나란하게 해요. 원판이 잘 도는지 돌려 봐요.",
        f"{SK_M} mm 꼬치 1개의 뒤 끝에 2 mm 멈춤 고리를 끼우고 안내 판의 곧은 틈에 뒤에서 앞으로 넣어요. 안내 판의 다리를 뒤판에 대고 "
        f"{SK_M} mm 꼬치 {len(H_GUIDE)}개를 {', '.join(H_GUIDE)} 구멍에 뒤판 뒷면과 나란해질 때까지 꽂아요. 꼬치 끝은 판 속에 들어가요.",
        "연결 막대의 긴 쪽 끝 구멍을 안내 판에서 나온 꼬치에 눌러 끼우고, 바늘대 단추를 꼭 끼워요. 점 하나, 둘, 셋 홈의 굴림쇠 구멍이 막대의 세 구멍 뒤에 오게 맞춰요.",
        f"{SK_S} mm 꼬치 3개를 막대 앞에서 세 구멍에 꼭 끼워 밀어요. 꼬치는 덮개의 틈을 지나 굴림쇠 구멍에 들어가요. 끝이 막대 앞면과 나란하면 돼요.",
        "원판 왼쪽과 오른쪽 테두리를 손가락으로 잡고 천천히 돌려요. 세모 표시가 한 바퀴 도는 동안 바늘대 단추가 눈금 사이를 몇 번 오르내리는지 세어 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리면 바늘대 단추는 몇 번 올라갈까요? 크랭크로 만든 기계와 무엇이 다를까요?",
         "연결 막대의 가운데는 어떤 길을 그릴까요? 원판이 반 바퀴 돌 때 그 길을 몇 번 돌까요?"],
    simplify=[
        "책은 직각으로 엇갈린 홈 둘에 미끄럼쇠 둘이에요. 플라스틱 미끄럼쇠는 마찰 때문에 걸려서, 둥근 굴림쇠 셋을 홈 셋(서로 60도)에 넣었어요. 굴림쇠 둘만 쓰면 홈이 엇갈리는 곳에서 옆 홈으로 빠져요. 한 바퀴에 두 번 왕복하는 까닭은 같아요.",
        "책의 원판에는 가운데 축이 있지만, 홈이 가운데를 지나가므로 원판 뒤의 굵고 둥근 굴대가 대신 받쳐요. 손잡이를 달면 연결 막대와 부딪혀서 원판 테두리를 잡고 돌려요.",
        "손가락이 끼지 않고 굴림쇠가 빠지지 않게 홈을 덮개로 덮고 좁은 틈만 냈어요. 굴림쇠는 안 보이고, 막대에 꽂은 핀 셋이 틈을 따라 움직여요.",
        "책 그림의 연결 막대 위 끝은 그림 밖이에요. 여기서는 안내 판의 곧은 틈을 지나는 핀과 바늘대 단추로 만들었어요(책 글의 재봉틀 바늘대).",
        f"원판 지름은 {2 * RD:g} mm, 바늘대는 {D:g} mm를 오르내려요. 막대를 뒤판 높이에 맞춰 줄여서 기울기는 {BETA_MAX:.0f}도까지예요.",
        f"원판 가운데 높이는 뒤판 아래 끝에서 {CC[1]:g} mm예요(3D 모델은 57.5 mm). 바닥판과 테두리 사이에 손가락이 안 끼게 올렸어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "홈 속, 굴림쇠 둘레, 굴대 둘레의 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "굴림쇠는 꼬치 둘레에서 잘 돌아야 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
    """(막대 묶음 무게 N, 원판 묶음 무게 N)"""
    rod = (mass_g(rod_local()) + mass_g(button_local())) * G9
    disk = (2 * mass_g(half_local()) + mass_g(groove_local()) + mass_g(cover_local()) + 3 * mass_g(roller_local())) * G9
    return rod, disk


K_SLOT = K.SKEWER_D / 2 / (RW / 2)                     # 굴림쇠: 꼬치 둘레의 마찰이 굴림쇠 반지름의 비만큼 줄어듦
K_PIN = 1.0                                            # 바늘대 핀은 틈에서 미끄러짐. 굴림쇠와 같은 깊이라 앞뒤 비틀림 없음
R_J = POST_R + CONE                                    # 굴대 마찰 반지름(원뿔 바깥)


def pairs_at(th):
    """벽이 끊기지 않은 곳(가운데에서 ZONE 밖)에 함께 있는 두 굴림쇠의 짝들: 어느 짝이 힘을 받는지는 놀음에 따라 달라 모두 봄"""
    s = slot_pos(th)
    return [(i, j) for i, j in ((0, 1), (0, 2), (1, 2)) if min(abs(s[i]), abs(s[j])) >= ZONE]


def solve(th, mu, way, load=1.0):
    """원판을 way(+1 반시계) 쪽으로 천천히 돌릴 때 필요한 돌림힘 N mm(짝마다 셈해 가장 큰 것). 끝에 load N 짐(움직임을 막음)과 막대 무게. 평형이 없으면(잠김) inf.
    막대(핀과 한 몸)에 걸리는 힘: 두 굴림쇠의 홈에 곧은 힘과 홈 따라 구름 마찰, 안내 틈의 옆 힘과 세로 마찰, 짐. 원판에는 그 반대 힘"""
    P, ty, _ = state(th)
    h = 0.01
    ds = [way * (a - b) for a, b in zip(slot_pos(th + h), slot_pos(th - h))]
    dy = way * (state(th + h)[1] - state(th - h)[1])
    T = np.array([0.0, ty])
    cross = lambda p, f: p[0] * f[1] - p[1] * f[0]                               # noqa: E731
    w_rod, w_disk = weights()
    sy = 1.0 if dy >= 0 else -1.0
    G = [(np.array([0.0, -load * sy]), T), (np.array([0.0, -w_rod]), np.array(P[0]))]
    C = np.array(CC)
    worst = 0.0
    for pair in pairs_at(th):
        best = math.inf
        for signs in ((a, b, c) for a in (1, -1) for b in (1, -1) for c in (1, -1)):
            F = []
            for k, sg in zip(pair, signs):
                a = (th + SLOTS[k]) * DEG
                u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
                F.append(v - mu * K_SLOT * sg * (1 if ds[k] >= 0 else -1) * u)
            F.append(np.array([1.0, -mu * K_PIN * signs[2] * sy]))
            Q = [np.array(P[pair[0]]), np.array(P[pair[1]])]
            A = np.array([[F[0][0], F[1][0], F[2][0]], [F[0][1], F[1][1], F[2][1]], [cross(Q[0] - T, F[0]), cross(Q[1] - T, F[1]), 0.0]])
            b = -np.array([sum(f[0] for f, _ in G), sum(f[1] for f, _ in G), sum(cross(p - T, f) for f, p in G)])
            if abs(np.linalg.det(A)) < 1e-9:
                continue
            x = np.linalg.solve(A, b)
            if any(x[i] * signs[i] < -1e-9 for i in range(3)):
                continue
            R = [x[0] * F[0], x[1] * F[1]]                                   # 원판이 막대를 미는 힘
            tau = way * (cross(Q[0] - C, R[0]) + cross(Q[1] - C, R[1]))
            press = R[0] + R[1]
            radial = math.hypot(press[0], press[1] + w_disk)
            journal = mu * radial * R_J * (1.0 + 2.0 * ((Z_S0 + Z_S1) / 2 - (Z_H0 + Z_C0) / 2) / (2 * POST_R))
            need = max(tau, 0.0) + journal
            best = need if best == math.inf else max(best, need)
        worst = max(worst, best)
    return worst


def hand_need(mu, slant):
    worst = 0.0
    for way in (1, -1):
        for th in np.arange(0.3, 360.0, 2.0):
            worst = max(worst, solve(th, mu, way) / (RD * math.cos(slant * DEG)))
    return float(worst)


def mu_lock():
    ok = lambda m: all(math.isfinite(solve(th, m, way)) for way in (1, -1) for th in np.arange(0.3, 360.0, 2.0))      # noqa: E731
    return X.first_lock(ok)


def work_err():
    """마찰 0 일 때 돌림힘이 가상 일(짐과 무게가 하는 일)과 맞는가: 가장 큰 차이 N mm"""
    worst, h = 0.0, 0.01
    w_rod, _ = weights()
    for th in np.arange(1.3, 360.0, 7.0):
        dty = (state(th + h)[1] - state(th - h)[1]) / (2 * h * DEG)
        dp = (state(th + h)[0][0][1] - state(th - h)[0][0][1]) / (2 * h * DEG)
        want = max(abs(dty) + w_rod * dp, 0.0)
        worst = max(worst, abs(solve(float(th), 0.0, 1) - want))
    return worst


def base_fe():
    """받침판이 원판을 앞으로 당길 때 휘는 것: 꼬치 자리에서 받치고 굴대 가장자리 네 곳에 50 뉴턴을 하나씩"""
    thick = [(None, Z_B), (pads(), Z_PAD), (circ(POST_R, CC, 96), Z_C1)]
    holes = [circ(K.FIT_D / 2, c, 32) for c in base_pegs()]
    supports = [("받침", circ(5.0, c, 24)) for c in base_pegs()]
    loads = [(pol(12.0, a, CC), X.HOLD, 10.0) for a in (0, 90, 180, 270)]
    return XP.plate_fe(base_rect(), holes, thick, supports, loads, each=True)


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid, roll = (Z_R0 + Z_R1) / 2, (Z_S0 + Z_S1) / 2
    out = [("굴림쇠 핀(막대를 앞에서 50 뉴턴으로 옆으로 밀어 두 핀이 나눠 받을 때)", X.skewer(H / 2, mid - roll, d, "외팔"), X.LIM_SK),
           ("바늘대 핀(같은 힘)", X.skewer(H / 2, mid - (Z_P0 + Z_P1) / 2, d, "외팔"), X.LIM_SK),
           ("원판 꼬치(덮개를 앞으로 50 뉴턴으로 당겨 네 개가 옆으로 나눠 받을 때)", X.skewer(H / 4, Z_CV1 - Z_G1, d, "두 끝"), X.LIM_SK),
           ("연결 막대 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * LR / 4 / (ROD_W * (Z_R1 - Z_R0) ** 2 / 6), X.LIM_P),
           ("연결 막대 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((ROD_W - K.FIT_D) * (Z_R1 - Z_R0)), X.LIM_P),
           ("굴림쇠 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((RW - K.TURN_D) * (Z_S1 - Z_S0)), X.LIM_P),
           ("덮개의 틈 가장자리(10 뉴턴으로 누를 때)", 10.0 * (GW - SLIT) / 2 / (10.0 * (Z_CV1 - Z_G1) ** 2 / 6), X.LIM_P),
           ("안내 판(가운데를 10 뉴턴으로 누를 때)", 10.0 * 2 * POST_X[0] / 4 / ((TY_LO - G_Y0) * (Z_P1 - Z_P0) ** 2 / 6), X.LIM_P),
           ("굴대 앞 턱(원판을 50 뉴턴으로 당길 때 층 사이)", H / (math.pi * POST_R * CONE), X.LIM_X),
           ("받침판(원판을 50 뉴턴으로 당길 때)", base_fe())]
    return out


def pulls():
    disk = [(*pol(RD, a, CC), z) for a in range(0, 360, 30) for z in (Z_H0, Z_CV1)]
    base = X.anchor_pull(base_rect(), base_pegs(), {"원판 테두리": disk, "원판 가운데 앞": [(*CC, Z_CV1)]})
    foot = unary_union([post_plan(-1), post_plan(1)])
    guide = X.anchor_pull(foot, guide_pegs(), {"바늘대 단추": [(0.0, y, Z_BT1) for y in (TY_LO, TY_HI)],
                                               "안내 판 모서리": [(sx * G_HW, y, Z_P1) for sx in (-1, 1) for y in (G_Y0, G_Y1)]})
    return base, guide


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """앞에서 본 윤곽과 앞면 높이. 원판 속의 굴림쇠도 넣음(못 드는지는 규칙과 입체 확인이 가림). 뒤판은 모두의 뒤라 입체 확인에만 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    disk = disk_outline().difference(slits())
    pegs = lambda cs: unary_union([circ(K.SKEWER_D / 2, c) for c in cs])      # noqa: E731
    return {"원판": ("W", fat(disk), Z_CV1),
            **{f"굴림쇠 {i}": ("R", fat(affinity.translate(roller_outline(), *q)), Z_S1) for i, q in enumerate(rod_pts()[1:], 1)},      # 핀으로 막대에 꿴 둥근 몸: 막대와 한 몸으로 옮겨 감
            "연결 막대": ("R", fat(rod_outline()), Z_R1),
            "바늘대 단추": ("R", fat(circ(BTN_R)), Z_BT1),
            "바늘대 뒤 고리": ("R", fat(circ(K.RING_OD / 2)), Z_NR1),
            "안내 판": ("fix", fat(guide_outline().difference(guide_slit())), Z_P1),
            "안내 꼬치": ("fix", fat(pegs(guide_pegs())), SK_M - K.BOARD_T),
            "받침판": ("fix", fat(base_rect()), Z_B),
            "받침판 두꺼운 곳과 꼬치": ("fix", fat(pads()), Z_PAD),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


def turn_path():
    def fn(t, e):
        P, ty, beta = state(t)
        return {"W": (t, CC), "R": (beta, (0.0, ty))}
    return X.Path("원판을 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("W", (RD, 0.0))], same="홈 방향과 세 핀의 자리, 막대 길이로 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "홈과 굴대의 놀음은 0.25 mm 라 윤곽 오차 0.3 mm 안에 듦"


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], no_play={g: WHY_PLAY for g in "WR"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def marks_(th):
        return [np.array([*pol(rr, a + th, CC), Z_CV1 + 0.05]) for a in (20, 70, 110, 160, 200, 250, 290, 340) for rr in (16.0, 36.0, 41.0)]

    def rod_(th):
        _, ty, beta = state(th)
        return [np.array([*pol(s, -90 + beta, (0.0, ty)), Z_R1 + 0.05]) for s in np.arange(12.0, LR - r - 4, 3.0)]

    def button_(th):
        ty = state(th)[1]
        return [np.array([*pol(rr, a, (0.0, ty)), Z_BT1 + 0.05]) for rr in (3.6, 6.4) for a in range(0, 360, 30)]

    def pins_(th):
        return [np.array([*pol(rr, a, p), Z_R1 + 0.05]) for p in state(th)[0] for rr in (0.5, 2.0) for a in range(0, 360, 45)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.7, 1.85, 4.35), (0.0, 1.64, -0.1), (0.0, 82.0, 20.0), 50.0)
    return X.seen({"원판 표시": marks_, "연결 막대": rod_, "바늘대 단추": button_, "핀 셋": pins_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def rim_fingers():
    """원판 왼쪽과 오른쪽 테두리 바깥에 지름 16 손가락(깊이 15)을 댔을 때 다른 것과의 거리"""
    worst = (99.0, "")
    for t in POSES:
        others = {**statics(), **movers(t)}
        for a in (-20, 0, 20, 160, 180, 200):
            c = pol(RD + X.FING_D / 2 + 0.3, a, CC)
            f = X.cyl(X.FING_D / 2, Z_CV1 - 14.0, Z_CV1 + 1.0, c[0], c[1])
            for nm, o in others.items():
                if nm not in ("뒤판",):
                    g = X.gap_of(f, o, 6.0)
                    if g < worst[0]:
                        worst = (g, nm)
    return worst


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    pegs = list(H_BASE) + list(H_GUIDE)
    rows.add("자리: 꼬치가 뒤판 구멍에, 기계가 바닥판 위이고 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in pegs) and len(set(pegs)) == len(pegs)
             and CC[1] - RD >= K.BASE_TOP + 6 and G_Y1 <= K.BOARD_Y[1] and TY_HI + BTN_R <= G_Y1,
             f"받침 꼬치 {', '.join(H_BASE)}, 안내 꼬치 {', '.join(H_GUIDE)}. 원판 가운데 높이 {CC[1]:g}, 원판 아래 끝 {CC[1] - RD:g}(바닥판 윗면 {K.BASE_TOP:g}), 안내 판 위 끝 {G_Y1:g}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    fine = np.arange(0.0, 360.0, 0.5)
    st = [state(a) for a in fine]
    ys = np.array([s[1] for s in st])
    peaks = int(((ys > np.roll(ys, 1)) & (ys >= np.roll(ys, -1))).sum())
    tx = max(abs((sum(p[0] for p in P) / 3) - LR * math.sin(b * DEG)) for P, _, b in st)
    dist = max(abs(math.dist(P[i], P[j]) - r * math.sqrt(3)) for P, _, _ in st for i, j in ((0, 1), (1, 2), (0, 2)))
    on = max(abs(-(p[0] - CC[0]) * math.sin((a + q) * DEG) + (p[1] - CC[1]) * math.cos((a + q) * DEG)) for a, (P, _, _) in zip(fine, st) for p, q in zip(P, SLOTS))
    rows.add("요점: 원판 한 바퀴에 바늘대 핀이 두 번 오르내리고, 늘 가운데 선 위이며, 세 핀은 저마다 제 홈의 가운데 선 위",
             peaks == 2 and tx < 1e-9 and dist < 1e-9 and on < 1e-9 and abs(ys.max() - ys.min() - D) < 0.01,
             f"가장 높은 곳 {peaks}번, 오르내림 {ys.max() - ys.min():.2f} mm, 높이 {ys.min():g}에서 {ys.max():g}, 막대 기울기 {BETA_MAX:.1f}도까지, 가로 벗어남 {tx:.1e}")
    sp = np.array([sorted(abs(v) for v in slot_pos(a)) for a in fine])
    hit_ = max(X.hit(movers(float(t))[f"굴림쇠 {i}"], movers(float(t))[f"굴림쇠 {j}"]) for t in np.arange(0.0, 360.0, 15.0) for i, j in ((1, 2), (2, 3), (1, 3)))
    rows.add("굴림쇠는 늘 제 홈 속에서 안 부딪치고, 홈이 엇갈리는 곳에는 한 번에 하나만 들어감(나머지 둘이 막대를 잡아 옆 홈으로 못 빠짐)",
             sp.max() <= D + 1e-6 and GEND - sp.max() >= 0.2 and hit_ < 1e-6 and sp[:, 1].min() >= ZONE and r * math.sqrt(3) - RW >= 2,
             f"홈을 따라 {sp.max():.2f} mm까지, 벽이 끊긴 데는 가운데에서 {ZONE:.1f} mm 안, 둘째로 가까운 굴림쇠는 늘 {sp[:, 1].min():.1f} mm 밖, 굴림쇠 사이 {r * math.sqrt(3) - RW:.1f} mm")
    g0 = rim_fingers()
    rows.add("원판 테두리를 잡고 돌릴 수 있음: 왼쪽과 오른쪽 테두리 바깥에 지름 16 손가락이 들어감", g0[0] > 0.2 and Z_CV1 - Z_H0 >= 12,
             f"테두리 두께 {Z_CV1 - Z_H0:.1f} mm(얕은 홈 {KN_N}곳), 손가락과 다른 것의 거리 {g0[0]:.1f} mm 이상({g0[1] or '없음'}), 손가락이 0.3 mm 떨어져 있을 때")
    err = work_err()
    rows.add("손 힘 셈 확인: 마찰 0 일 때 돌림힘이 짐과 무게가 하는 일과 같음", err < 0.05, f"가장 큰 차이 {err:.4f} 뉴턴 밀리미터")
    lock = mu_lock()
    rows.add("홈과 틈이 안 잠김: 힘을 받을 수 있는 두 굴림쇠 짝마다 셈해 잠기는 마찰 계수가 0.847 넘음", lock >= X.LOCK_NEED,
             f"잠기기 시작하는 마찰 계수 {lock:.2f}(2도마다, 두 방향. 굴림쇠 마찰은 {K_SLOT:.2f}배, 안내 틈 마찰 {K_PIN:.2f}배. 바늘대 핀과 굴림쇠가 같은 깊이라 앞뒤 비틀림 없음)")
    need = {m: {"바로": hand_need(m, 0.0), "15도 비스듬히": hand_need(m, 15.0)} for m in X.MUS}
    rows.add(*X.hand_row({"원판 테두리 돌리기": need}))
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 원판, 굴림쇠, 연결 막대, 단추, 뒤 고리, 안내 판(다리와 한 몸), 꼬치, 받침판, 바닥판(뺀 짝 없음)")
    rows.stress(stress_rows(), note="잡고 누르는 힘은 50 뉴턴, 가는 판을 누르는 힘은 10 뉴턴")
    bp, gp = pulls()
    rows.pegs(bp, len(H_BASE))
    rows.pegs(gp, len(H_GUIDE))
    v, who, n = X.overlap(statics(), movers, POSES + [7.0, 52.0, 97.0])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(THETA0)
    f, b_ = (0, 0, 1), (0, 0, -1)
    disk = [m["뒤 고리 위 반쪽"], m["뒤 고리 아래 반쪽"]]
    stop = {"원판 앞": X.first_stop(disk[0] + disk[1], [S["받침판"]], f), "원판 뒤": X.first_stop(disk[0] + disk[1], [S["받침판"]], b_),
            "굴림쇠 앞": X.first_stop(m["굴림쇠 1"], [m["덮개"]], f), "굴림쇠 뒤": X.first_stop(m["굴림쇠 2"], [m["홈 원판"]], b_),
            "막대 앞": X.first_stop(m["연결 막대"], [m["바늘대 단추"]], f), "막대 뒤": X.first_stop(m["연결 막대"], [m["덮개"]], b_),
            "바늘대 앞": X.first_stop(m["바늘대 뒤 고리"], [S["안내 판"]], f)}
    rows.add("안 빠짐: 턱, 덮개, 고리, 단추가 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    a = m
    od = X.assembly([S["뒤판"], S["바닥판"]], [("받침판", S["받침판"], z, 30), *((f"받침 꼬치 {h}", S[f"받침 꼬치 {h}"], z, 30) for h in H_BASE)])
    od += X.assembly([S["뒤판"], S["받침판"], *(S[f"받침 꼬치 {h}"] for h in H_BASE)],
                     [("뒤 고리 위", a["뒤 고리 위 반쪽"], (math.cos((THETA0 + 90) * DEG), math.sin((THETA0 + 90) * DEG), 0), 12),
                      ("뒤 고리 아래", a["뒤 고리 아래 반쪽"], (math.cos((THETA0 - 90) * DEG), math.sin((THETA0 - 90) * DEG), 0), 12),
                      ("홈 원판", a["홈 원판"], z, 30), *((f"굴림쇠 {i}", a[f"굴림쇠 {i}"], z, 20) for i in (1, 2, 3)), ("덮개", a["덮개"], z, 20),
                      *((f"원판 꼬치 {i}", a[f"원판 꼬치 {i}"], z, 30) for i in range(1, 5))])
    sub = a["바늘대 핀"] + a["바늘대 뒤 고리"]
    od += X.assembly([S["안내 판"]], [("바늘대 핀과 뒤 고리", sub, back, 30)])
    built = [S["뒤판"], S["받침판"], a["덮개"], a["홈 원판"], *(a[f"굴림쇠 {i}"] for i in (1, 2, 3))]
    od += X.assembly(built, [("안내 판 묶음", S["안내 판"] + sub, z, 30),
                             *((f"안내 꼬치 {h}", S[f"안내 꼬치 {h}"], z, 30) for h in H_GUIDE),
                             ("연결 막대", a["연결 막대"], z, 30), ("단추", a["바늘대 단추"], z, 20), *((f"굴림쇠 핀 {i}", a[f"굴림쇠 핀 {i}"], z, 30) for i in (1, 2, 3))])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_S - K.BOARD_T <= Z_PAD and SK_M - K.BOARD_T < Z_P1
              and Z_CPIN >= Z_H0 and Z_H1 - Z_CPIN >= 4.0 and Z_S0 <= Z_SPIN < Z_S0 + 1.0 and Z_NR0 == Z_NPIN and Z_BT0 + 3.0 < Z_NPIN + SK_M <= Z_BT1)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 끝이 지나가는 막대에 안 걸림", ok_len,
             f"{CUT_TXT}. 원판 꼬치 {Z_CPIN:g}에서 {Z_CV1:g}(뒤 고리에 {Z_H1 - Z_CPIN:g} mm 물림), 굴림쇠 핀 {Z_SPIN:g}에서 {Z_R1:g}, 바늘대 핀 끝 {Z_NPIN + SK_M:g}, 안내 꼬치 끝 {SK_M - K.BOARD_T:g}(안내 판 앞면 {Z_P1:g}보다 뒤, 막대 뒷면 {Z_R0:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    body = [T[0].split("다듬어요.")[1], *T[1:]]
    used_ = [(int(x_), int(y_)) for t_ in body for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(pegs)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"받침": ("#cbd5e1", "#475569"), "원판": ("#fdba74", "#9a3412"), "안내": ("#e2e8f0", "#475569"), "막대": ("#93c5fd", "#1e40af"),
       "쇠": ("#ddd6fe", "#4c1d95"), "단추": ("#fde047", "#854d0e")}


def front(th):
    """앞에서 본 모양"""
    P, ty, beta = state(th)
    turn = lambda g: affinity.translate(rot(g, th), *CC)                                 # noqa: E731
    at = lambda g, Q, a: affinity.translate(rot(g, a), *Q)                               # noqa: E731
    return {"받침": unary_union([base_rect(), pads()]).difference(unary_union([K.fit_hole(*c) for c in base_pegs()])),
            "원판": turn(disk_outline().difference(unary_union([slits(), pin_holes()]))), "표시": turn(cover_marks()),
            "홈": turn(groove()), "쇠": unary_union([at(roller_plan(), p, 0.0) for p in P]),
            "안내": guide_plan(), "막대": at(rod_plan(), (0.0, ty), beta), "단추": affinity.translate(circ(BTN_R).difference(K.fit_hole()), 0.0, ty)}


def draw_assembly():
    f = K.Fig(1460, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "원판 한 바퀴에 바늘대 단추는 두 번 올라갔다 내려와요", "s", "start", px=True)
    s = 4.6
    f.at(590, 880, s)
    f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    th = THETA0
    g = front(th)
    P, ty, beta = state(th)
    for k, c in (("받침", "받침"), ("원판", "원판"), ("안내", "안내")):
        f.path(g[k], *COL[c], 1.0, 0.95)
    f.path(g["표시"], "#9a3412", "none", 0, 0.8)
    f.path(g["쇠"], "none", "#4c1d95", 1.1, 0.9)
    f.path(g["막대"], *COL["막대"], 1.0, 0.8)
    f.path(g["단추"], *COL["단추"], 1.0, 1.0)
    for h in H_BASE + H_GUIDE:
        c = K.hole(h)
        f.skewer_end(*c, name="")
    for h in H_BASE:
        c = K.hole(h)
        if h[0] in "DR":
            f.text(c[0] + (-9.0 if c[0] < 0 else 9.0), c[1] - 1.2, h, "hn", "end" if c[0] < 0 else "start")
        else:
            f.text(c[0], c[1] + (6.4 if c[1] > 60 else -8.6), h, "hn")
    for h in H_GUIDE:
        c = K.hole(h)
        if h[0] in "GO":
            f.text(c[0] + (-9.0 if c[0] < 0 else 9.0), c[1] - 1.2, h, "hn", "end" if c[0] < 0 else "start")
    for c in cpins():
        f.skewer_end(*affinity.translate(rot(Point(*c), th), *CC).coords[0], name="")
    for c in (*P, (0.0, ty)):
        f.skewer_end(*c, name="")
    f.arc_arrow(CC[0], CC[1], 49.0, 150, 205)
    f.line(-28.0, TY_LO, -28.0, TY_HI, "arr", True, True)
    f.label(pol(RD, 190, CC)[0] + 1, pol(RD, 190, CC)[1], -100, 45, "테두리를 잡고 돌려요", "end")
    f.label(P[1][0] - 2, P[1][1], -100, 84, "굴림쇠 핀(셋)", "end")
    f.label(P[2][0] + 6, P[2][1] - 4, 90, 36, "굴림쇠(덮개 속)", "start")
    f.label(*pol(39.0, th, CC), 90, 66, "점 하나 = 홈 1", "start")
    f.label(pol(30.0, -90 + beta, (0.0, ty))[0] + 3, pol(30.0, -90 + beta, (0.0, ty))[1], 90, 106, "연결 막대", "start")
    f.label(5, ty, 90, 140, "바늘대 단추", "start")
    f.label(-40, 164, -100, 160, "안내 판(곧은 틈)", "end")
    f.label(-70, 75, -100, 110, "받침판(뒤)", "end")
    f.text(1090, 70, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0 = 9.0, 1100
    rows_ = [("굴림쇠 핀", [(Z_S0, Z_S1, "굴림쇠"), (Z_G1, Z_CV1, "덮개 틈"), (Z_R0, Z_R1, "막대")], 150, (Z_SPIN, Z_SPIN + SK_S)),
             ("바늘대 핀", [(Z_NR0, Z_NR1, "고리"), (Z_P0, Z_P1, "안내 판"), (Z_R0, Z_R1, "막대"), (Z_BT0, Z_BT1, "단추")], 290, (Z_NPIN, Z_NPIN + SK_M)),
             ("원판 꼬치", [(Z_H0, Z_H1, "뒤 고리"), (Z_G0, Z_G1, "홈 원판"), (Z_G1, Z_CV1, "덮개")], 430, (Z_CPIN, Z_CPIN + SK_S))]
    for nm, seg, y, length in rows_:
        f.raw(f'<text x="{x0}" y="{y - 32}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        f.raw(f'<rect x="{x0 + length[0] * k:.1f}" y="{y - 3}" width="{(length[1] - length[0]) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        n = 0
        for a, b, lab in seg:
            if not lab:
                continue
            f.raw(f'<rect x="{x0 + a * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.8" stroke="#475569"/>')
            ty_ = y + 30 if n % 2 == 0 else y + 44
            n += 1
            f.raw(f'<text x="{x0 + (a + b) / 2 * k:.1f}" y="{ty_}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"오르내림 {D:g} mm, 원판 지름 {2 * RD:g} mm", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 1개")):
        f.text(1090, 520 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"base": (240, 240, 2.6), "half": (600, 240, 2.8), "disk": (880, 240, 2.8), "cover": (1150, 240, 2.6),
          "roller": (130, 640, 5.0), "rod": (340, 640, 2.8), "button": (500, 640, 5.0), "guide": (740, 640, 3.0)}
    more = {"base": [f"굴대 지름 {2 * POST_R:g}, 앞 턱 {2 * (POST_R + CONE):g}", f"꼬치 구멍 {len(H_BASE)}개"], "half": [f"2개, 지름 {2 * RD:g}"], "disk": [f"홈 폭 {GW:g}, 홈 셋은 서로 60도"],
            "cover": [f"틈 폭 {SLIT:g}"], "roller": [f"3개, 지름 {RW:g}"], "rod": [f"핀 셋은 가운데에서 {r:g}", f"위 구멍까지 {LR:g}"], "button": [f"지름 {2 * BTN_R:g}"], "guide": [f"틈 폭 {SLIT:g}, 길이 {D + SLIT:g}"]}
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
    K.notes(g, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.",
                     "뒤 고리 반쪽은 2개, 굴림쇠는 3개 뽑고 나머지는 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(THETA0)
    P, ty, _ = state(THETA0)
    base, disk, guide, rod, btn = q["받침"], q["원판"], q["안내"], q["막대"], q["단추"]
    halves = affinity.translate(circ(RD).difference(circ(POST_R + JGAP)), *CC)
    hole4 = affinity.translate(rot(pin_holes(), THETA0), *CC)
    grooved = affinity.translate(rot(disk_outline().difference(groove()), THETA0), *CC).difference(hole4)
    pins = [circ(K.SKEWER_D / 2, c) for c in P]
    steps = [
        dict(cap=T[0], new=[base], sk=H_BASE),
        dict(cap=T[1], new=[halves, grooved], old=[base], sk_old=H_BASE),
        dict(cap=T[2], new=[q["쇠"], disk, *(affinity.translate(rot(circ(K.SKEWER_D / 2, c), THETA0), *CC) for c in cpins())], old=[base], sk_old=H_BASE),
        dict(cap=T[3], new=[guide, circ(K.SKEWER_D / 2, (0.0, ty))], old=[base, disk], sk=H_GUIDE, sk_old=H_BASE),
        dict(cap=T[4], new=[rod, btn], old=[base, disk, guide], sk_old=H_BASE + H_GUIDE),
        dict(cap=T[5], new=pins, old=[base, disk, guide, rod, btn], sk_old=H_BASE + H_GUIDE),
        dict(cap=T[6], old=[base, disk, guide, rod, btn], sk_old=H_BASE + H_GUIDE, spin=[(CC[0], CC[1], 49.0, 150, 215)], arrows=[(-28, TY_LO, -28, TY_HI), (-28, TY_HI, -28, TY_LO)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 15), per_row=4, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(THETA0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=32, el=18), steps=[
        dict(text=T[0], add=[pr("base", S["받침판"]), *(sk_(SK_S, h, S[f"받침 꼬치 {h}"]) for h in H_BASE)]),
        dict(text=T[1], add=[pr("half", m["뒤 고리 위 반쪽"]), pr("half", m["뒤 고리 아래 반쪽"]), pr("disk", m["홈 원판"])]),
        dict(text=T[2], add=[*(pr("roller", m[f"굴림쇠 {i}"]) for i in (1, 2, 3)), pr("cover", m["덮개"]), *(sk_(SK_S, "원판", m[f"원판 꼬치 {i}"]) for i in range(1, 5))]),
        dict(text=T[3], add=[sk_(SK_M, "바늘대 핀", m["바늘대 핀"]), rg(2, m["바늘대 뒤 고리"]), pr("guide", S["안내 판"]),
                             *(sk_(SK_M, h, S[f"안내 꼬치 {h}"]) for h in H_GUIDE)]),
        dict(text=T[4], add=[pr("rod", m["연결 막대"]), pr("button", m["바늘대 단추"])]),
        dict(text=T[5], add=[sk_(SK_S, "굴림쇠 핀", m[f"굴림쇠 핀 {i}"]) for i in (1, 2, 3)]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
