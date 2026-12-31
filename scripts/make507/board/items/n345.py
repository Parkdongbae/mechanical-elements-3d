# 345 거꾸로 요동(진자) 기관 — 출력만으로 만들기
# 위 끝 축(K15)에 매단 실린더가 진자처럼 흔들리고, 아래로 나온 피스톤 막대 끝이 아래 크랭크(K6) 핀에 바로 걸린다(안내 없음, 증기 없이 움직임만).
# 손은 크랭크 핀 끝의 손잡이를 잡고 크랭크를 돌린다.
# 손가락 끼임 때문에 정한 모양: 실린더는 뒤판과 덮개 두 장, 피스톤과 막대는 긴 막대 하나(긴 홈이 실린더를 꿴 꼬치 두 개를 타고 미끄러짐).
#   막대가 실린더보다 넓고, 막대 위 끝이 늘 실린더 위로 나와 있다. 그래서 막대에 얹힌 손가락이 실린더 끝에 걸리는 턱이 없다
#   (같은 폭, 막대가 좁은 것, 위 끝이 속에 숨는 것은 끼임 셈에서 43~85 N 으로 넘었다). 받침은 큰 판 한 장이라 흔들리는 것 가까이에 모서리가 없다.
# 원본(src/mm507/models/m345.ts, docs/mm507-sheets/345.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 크랭크 각 th(도, 반시계) 하나로 정해진다.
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

NO = 345
NAME = "거꾸로 요동 기관"
MODEL = "m345"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_C = "K15", "K6"                                 # 실린더가 매달리는 축, 크랭크 축
O, CC = K.hole(H_O), K.hole(H_C)
D = O[1] - CC[1]                                       # 90
CR = 26.0                                              # 크랭크 반지름(긴 손잡이를 작은 힘으로 돌리게 원본 비율보다 크게)
LT = 139.0                                             # 크랭크 핀에서 막대 위 끝까지
TH0 = 152.6                                            # 설계표 t = 0 의 크랭크 각(도)
H_PEG = [f"{c}{r}" for c in "FP" for r in (3, 5, 8, 11, 13, 14, 15)]   # 받침판 고정 꼬치

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 5.0                                             # 받침판 앞면
Z_REC = 2.6                                            # 크랭크 원판이 들어가는 받침판 오목의 바닥
Z_BOSS = 13.1                                          # 실린더 축 둔덕 앞면
Z_ARM0, Z_ARM1, Z_HUB, Z_PB = 2.9, 7.4, 19.0, 19.5     # 크랭크 원판, 통(축을 길게 물어 안 비틀리게), 핀 둔덕
Z_BORE = 15.8                                          # 통 앞의 고리 자리(고리와 꼬치 끝이 통 속에 숨음)
Z_RING = 16.0                                          # K6 멈춤 고리(2 mm)
Z_FL0, Z_FL1 = 13.6, 19.6                              # 실린더 뒤판
Z_CV0, Z_CV = 28.4, 34.0                               # 실린더 덮개
Z_PI0, Z_PI1 = 20.0, 28.0                              # 피스톤과 막대
Z_KN0, Z_KN1 = 28.5, 61.4                              # 긴 손잡이(실린더 덮개보다 앞에서 손가락이 잡게)
Z_PP = 28.2                                            # 크랭크 원판과 한 몸인 핀 기둥의 앞 끝(막대 눈이 도는 곳)
Z_PIN0 = 15.0                                          # 손잡이 꼬치 뒤 끝(핀 기둥의 앞에서 판 구멍 바닥)
Z_DW0 = Z_FL0 + 0.2                                    # 실린더 묶음 꼬치 뒤 끝
SK_AX, SK_FIX, SK_PIN, SK_DW = 25, 15, 25, 20

# ═════════════════ 모양 치수 ═════════════════
KNOB_R, PB_R, HUB_R, ARM_W = 6.5, 6.5, 13.0, 14.0
DISC_R, REC_R = 32.6, 33.4                             # 크랭크 원판과 받침판 오목의 반지름
PIN_BR = 4.8                                           # 막대 눈이 도는 핀 기둥의 반지름
BOSS_R = 6.0
ROD_HW = 9.0                                           # 피스톤과 막대의 반폭
CYL_HW = 7.0                                           # 실린더 반폭(막대보다 좁아야 턱에 손가락이 안 걸림)
RAIL_W = 5.0                                           # 실린더 뒤판 가운데의 긴 턱(덮개 자리를 잡고 긴 홈 속을 지남)
SLOT_W = K.TURN_D                                      # 막대의 긴 홈 폭(꼬치 둘이 타는 곳, 손가락이 못 들어가는 폭)
V1, V2 = -8.0, 32.0                                    # 두 꼬치의 자리(실린더 축에서 크랭크 쪽이 +, 위 꼬치는 축 위)
CYL_V = (V1 - 6.0, V2 + 4.9)
SLOT_WS = (D - CR - V2 - SLOT_W / 2, D + CR - V1 + SLOT_W / 2)       # 긴 홈의 두 끝(눈에서 잰 거리)
TAIL_MIN = CYL_V[0] - (D + CR - LT)                    # 막대 위 끝이 실린더 위로 가장 적게 나온 길이
PL_HW = 56.0
PL_Y = (28.0, 242.0)
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def rounded(g, r):
    return g.buffer(-r, join_style=2).buffer(r, 16)


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(th):
    """크랭크 각 th(도) → 크랭크 핀 P, s = |OP|, 실린더 기울기 g(도, 곧게 아래가 0), 피스톤 위 끝의 자리 v"""
    P = (CC[0] + CR * math.cos(th * DEG), CC[1] + CR * math.sin(th * DEG))
    s = math.dist(O, P)
    g = math.atan2(P[1] - O[1], P[0] - O[0]) / DEG + 90.0
    return dict(P=P, s=s, g=g, v=s - LT, th=th)


GMAX = math.asin(CR / D) / DEG


# ═════════════════ 평면 윤곽(저마다의 좌표). 실린더·막대는 +v 가 아래(−y) ═════════════════
def vbox(u0, v0, u1, v1):
    return box(u0, -v1, u1, -v0)


def cyl_outer():
    return rounded(vbox(-CYL_HW, CYL_V[0], CYL_HW, CYL_V[1]), 1.0)


def stud_xy():
    return [(0.0, -V1), (0.0, -V2)]


def floor_plan():
    return cyl_outer().difference(unary_union([K.turn_hole(0, 0), *[K.fit_hole(*p) for p in stud_xy()]]))


def stud_plan():
    """두 꼬치 사이의 긴 턱: 덮개가 얹혀 앞뒤 틈이 정해짐"""
    return vbox(-RAIL_W / 2, max(V1 + 4.6, 6.0), RAIL_W / 2, V2 - 4.6)      # 축 구멍은 비움


def cover_plan():
    return cyl_outer().difference(unary_union([K.fit_hole(*p) for p in stud_xy()]))


def rod_plan():
    """피스톤과 막대(눈 = 원점, +y 가 실린더 축 쪽 위)"""
    body = unary_union([box(-ROD_HW, 0.0, ROD_HW, LT - 4.0), circ(ROD_HW), rounded(box(-ROD_HW, LT - 14.0, ROD_HW, LT), 3.0)])
    slot = K.stadium((0, SLOT_WS[0] + SLOT_W / 2), (0, SLOT_WS[1] - SLOT_W / 2), SLOT_W)
    return body.difference(unary_union([circ(PIN_BR + 0.2), slot]))


def arm_plans():
    """크랭크: 둥근 원판, 축을 무는 통, 핀 둔덕"""
    plate = circ(DISC_R).difference(K.turn_hole(0, 0))
    hub = circ(HUB_R).difference(K.turn_hole(0, 0))
    boss = circ(PB_R, (CR, 0))
    return plate, hub, boss


def knob_plan():
    return circ(KNOB_R).difference(K.fit_hole(0, 0))


def peg_xy():
    return [K.hole(h) for h in H_PEG]


def plate_plan():
    return rounded(box(-PL_HW, PL_Y[0], PL_HW, PL_Y[1]), 4.0).difference(unary_union([K.fit_hole(*c) for c in (O, CC, *peg_xy())]))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def plate():
    m = K.prism(plate_plan(), 0.0, Z_PL)
    m += K.prism(circ(BOSS_R, O).difference(K.fit_hole(*O)), Z_PL - 0.01, Z_BOSS)
    return m - K.prism(circ(REC_R, CC), Z_REC, Z_PL + 1.0)


@lru_cache(None)
def cyl_body():
    return K.prism(floor_plan(), Z_FL0, Z_FL1) + K.prism(stud_plan(), Z_FL1 - 0.01, Z_CV0)


@lru_cache(None)
def cover():
    return K.prism(cover_plan(), Z_CV0, Z_CV)


@lru_cache(None)
def piston_local():
    return K.prism(rod_plan(), Z_PI0, Z_PI1)


@lru_cache(None)
def crank_local():
    plate_, hub, boss = arm_plans()
    m = K.prism(plate_, Z_ARM0, Z_ARM1) + K.prism(hub, Z_ARM1 - 0.5, Z_HUB) + K.prism(boss, Z_ARM1 - 0.5, Z_PB)
    m += K.prism(circ(PIN_BR, (CR, 0)), Z_PB - 0.5, Z_PP)
    m -= K.prism(K.fit_hole(CR, 0), Z_PIN0, Z_PP + 1.0)                # 막힌 구멍: 꼬치가 바닥까지 들어감
    return m - K.prism(circ(K.RING_OD / 2 + 0.25), Z_BORE, Z_HUB + 1.0)


@lru_cache(None)
def knob_local():
    return K.prism(knob_plan(), Z_KN0, Z_KN1)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


def place(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def statics():
    holes = [O, CC, *peg_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침판": plate(),
         "실린더 축 꼬치": board_sk(O, SK_AX), "크랭크 축 꼬치": board_sk(CC, SK_AX), "크랭크 고리": ring(CC, Z_RING)}
    for h, c in zip(H_PEG, peg_xy()):
        d[f"받침 꼬치 {h}"] = board_sk(c, SK_FIX)
    return d


def movers(th):
    s = state(th)
    P, g = s["P"], s["g"]
    out = {"실린더 뒤판": place(cyl_body(), g, O), "덮개": place(cover(), g, O), "피스톤과 막대": place(piston_local(), g, P),
           "크랭크": place(crank_local(), th, CC), "손잡이": place(knob_local(), 0.0, P), "크랭크 핀 꼬치": sk(P, Z_PIN0, Z_PIN0 + SK_PIN)}
    for i, q in enumerate(stud_xy()):
        c = mv(Point(*q), g, O).coords[0]
        out[f"묶음 꼬치 {i + 1}"] = sk(c, Z_DW0, Z_DW0 + SK_DW)
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="345-cylinder.stl", label="실린더 뒤판(가운데 긴 턱이 한 몸)", count=1, make=lambda: flat_make(cyl_body()), pose="판을 바닥에 놓고 턱이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="345-cover.stl", label="실린더 덮개", count=1, make=lambda: flat_make(cover()), pose="눕혀서 뽑아요"),
    dict(file="345-piston.stl", label="피스톤과 막대(긴 홈이 있는 한 몸)", count=1, make=lambda: flat_make(piston_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="345-crank.stl", label="크랭크 원판(통과 핀 기둥이 한 몸)", count=1, make=lambda: flat_make(crank_local()), pose="원판을 아래로, 통과 핀 기둥이 위로 서게 뽑아요"),
    dict(file="345-knob.stl", label="손잡이", count=1, make=lambda: flat_make(knob_local()), pose="세워서 뽑아요"),
    dict(file="345-plate.stl", label="받침판(둥근 둔덕이 있고 둥글게 오목한 큰 판)", count=1, make=lambda: flat_make(plate()), pose="판을 바닥에 놓고 둔덕이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="실린더가 매달리는 축과 크랭크 축", at=[H_O, H_C]),
    dict(len=SK_FIX, count=len(H_PEG), use="받침판 고정", at=list(H_PEG)),
    dict(len=SK_PIN, count=1, use="핀 기둥 앞 구멍과 손잡이를 잇는 속심", at=["핀 기둥"]),
    dict(len=SK_DW, count=2, use="실린더 묶음(뒤판과 덮개를 묶고 막대의 긴 홈이 타는 곳)", at=["실린더"]),
]
RINGS = {2: 1, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="실린더는 위쪽 축에 매달려 있고, 실린더를 지나는 피스톤 막대의 아래 끝은 크랭크 핀에 바로 걸려 있어요. 크랭크를 돌리면 핀이 좌우로 움직이니까 "
              "실린더가 추처럼 흔들리며 막대 쪽을 따라가고, 핀이 위아래로 움직이는 만큼 막대는 실린더 속을 오르내려요. 그래서 막대를 곧게 잡아 주는 안내가 없어도 돼요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"큰 받침판(둔덕이 앞)을 뒤판에 대요. 판 위쪽은 뒤판보다 많이 올라가요. 15 mm 꼬치 14개를 {', '.join(H_PEG)} 구멍에 뒤판 뒷면과 나란하게 앞에서 꽂아요.",
        f"25 mm 꼬치 1개를 {H_O} 구멍(위)에, 25 mm 꼬치 1개를 {H_C} 구멍(아래)에 뒤판 뒷면과 나란하게 꽂아요.",
        "책상에서 실린더 뒤판의 긴 턱에 피스톤 막대의 긴 홈을 씌워요. 긴 쪽이 실린더 위로 나오게 해요. 덮개를 얹고 20 mm 꼬치 2개를 덮개, 긴 홈, 뒤판에 꿰어 묶어요. 막대가 가볍게 미끄러지는지 봐요.",
        f"크랭크 원판의 가운데 통 구멍을 {H_C} 꼬치에 끼워 받침판의 둥근 오목에 넣고, 2 mm 멈춤 고리 1개를 원판 가운데 둥근 자리 속에 밀어 넣어요. 고리가 둥근 자리 속에 다 들어가고 꼬치 끝이 통 앞면과 나란하면 돼요.",
        f"실린더 뒷면의 구멍을 {H_O} 꼬치에 끼우면서, 동그란 구멍이 있는 아래쪽 막대 끝을 크랭크 원판의 핀 기둥에 함께 끼워요. 실린더와 막대가 가볍게 움직여야 해요.",
        "25 mm 꼬치 1개를 핀 기둥 앞 구멍에 바닥까지 꽂고, 손잡이를 꼬치에 꽂아 핀 기둥에 닿기 직전까지 밀어요. 손잡이와 막대 사이는 머리카락만큼 떨어지게 해요.",
        "손잡이를 잡고 천천히 돌려 봐요. 실린더가 진자처럼 좌우로 흔들리고, 막대가 실린더 속을 오르내려요.",
    ],
    ask=["크랭크를 한 바퀴 돌리는 동안 실린더는 왼쪽과 오른쪽으로 각각 몇 번 기울까요? 가장 많이 기울 때 크랭크 핀은 어디에 있나요?",
         "막대 위 끝이 가장 높이 올라올 때와 가장 낮을 때 실린더는 곧게 서 있나요? 그때 크랭크 핀은 어디에 있나요?"],
    simplify=[
        "김(증기)은 빼고, 손으로 크랭크 핀 끝의 손잡이를 잡고 돌려요. 원본에는 없는 손잡이예요.",
        f"뒤판 높이에 맞춰 두 축 사이를 줄였어요. 모델은 110 mm, 여기서는 {D:g} mm예요. 크랭크 반지름은 {CR:g} mm(모델 20.5)예요. "
        f"그래서 실린더는 좌우로 {GMAX:.1f}도씩 기울고(모델 10.7도), 막대는 {2 * CR:g} mm 오르내려요(모델 41).",
        "원본과 가장 다른 점: 진짜 기관의 피스톤 막대는 실린더 아래로만 나오지만, 여기서는 막대가 실린더 위로도 길게 나와 있어요. 막대 위 끝이 실린더 속에 있으면 손가락이 끼어 세게 눌릴 수 있어서예요.",
        "둥근 실린더와 둥근 피스톤 대신 납작한 판 두 장 사이를 긴 막대가 미끄러져요. 피스톤은 따로 만들지 않았고 실린더 속은 보이지 않아요. 실린더 폭도 막대보다 좁아요. 턱이 생기면 손가락이 걸리기 때문이에요.",
        "모델의 기둥 둘, 위 가로 막대, 바닥의 크랭크 받침은 큰 받침판 한 장이 대신해요. 판이 큰 것은 흔들리는 것 가까이에 모서리가 없게 하려는 거예요. 패킹 누르개와 너트는 뺐어요.",
        "막대와 실린더 무게 때문에 손을 놓으면 크랭크 핀이 아래쪽으로 내려가 멈춰요.",
    ],
    note="모든 부품을 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트면 돼요. "
         "막대가 뻑뻑하면 긴 홈 안을 사포로 조금 갈아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
    """(실린더+덮개+못 N, 그 무게중심 v), (피스톤 N, 눈에서 무게중심까지), (크랭크+핀+손잡이 N, 축에서 무게중심까지)"""
    mc = mass_g(cyl_body()) + mass_g(cover()) + 2 * 0.3
    vc = -unary_union([floor_plan()]).centroid.y
    mp = mass_g(piston_local())
    pc = rod_plan().centroid.y
    parts = [(mass_g(crank_local()), 0.0), (mass_g(knob_local()) + 0.6, CR)]
    mk = sum(m for m, _ in parts)
    return (mc * G9, vc), (mp * G9, pc), (mk * G9, sum(m * x for m, x in parts) / mk)


JOINT_K = 3.0                                          # 핀이 앞뒤로 어긋난 비틀림까지 쳐서 관절 마찰을 3배로 봄


def _pot(th):
    (wc, vc), (wp, pc), (wk, rk) = weights()
    s = state(th)
    g, P = s["g"] * DEG, s["P"]
    return wc * (O[1] - vc * math.cos(g)) + wp * (P[1] + pc * math.cos(g)) + wk * (CC[1] + rk * math.sin(th * DEG))


def drive(th, mu, way, load=1.0):
    """크랭크를 way(+1 반시계) 쪽으로 천천히 돌릴 때: (핀 관절과 미끄럼의 마찰·무게·1 뉴턴 짐을 이기는 돌림힘 N mm(축 마찰 빼고), 핀에 걸리는 힘 (x, y)). 잠기면 (inf, None)"""
    (wc, vc), (wp, pc), (wk, rk) = weights()
    s, d = state(th), 1e-3
    a, b = state(th - d), state(th + d)
    ds = (b["s"] - a["s"]) / (2 * d * DEG)                       # mm / rad
    dg = (b["g"] - a["g"]) / (2 * d)
    dU = (_pot(th + d) - _pot(th - d)) / (2 * d * DEG)
    g = s["g"] * DEG
    r = K.TURN_D / 2
    Fn = Fp = 0.0
    for it in range(200):
        side = abs(Fn) + abs(Fp)
        FO = wc + wp + load + side
        tau = wc * abs(vc * math.sin(g)) + mu * JOINT_K * FO * r        # 실린더를 돌리는 데 드는 돌림힘
        n = tau * (s["s"] - V2) / (s["s"] * (V2 - V1))          # 위 꼬치가 막대를 미는 힘
        p = n * (s["s"] - V1) / (s["s"] - V2)                    # 아래 꼬치
        done = abs(n - Fn) + abs(p - Fp) < 1e-9
        Fn, Fp = n, p
        if done:
            break
        if not math.isfinite(Fn) or Fn > 1e5:
            return math.inf, None
    side = abs(Fn) + abs(Fp)
    FP = wp + load + side
    FO = wc + wp + load + side
    T = way * dU + load * abs(ds)
    T = max(T, 0.0) + mu * JOINT_K * (FO * r * abs(dg) + FP * (PIN_BR + 0.2) * abs(1 - dg) + side * abs(ds))
    pin = (math.copysign(side, -math.cos(th * DEG)), -(wp + load))
    return T, pin


J_C = X.Journal((Z_ARM0, Z_ARM0 + 2.0), (Z_BORE - 2.0, Z_BORE), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands(way=1.0):
    return X.pushes((CR, 0.0, Z_KN1 - 7.5), (CR, 0.0, Z_KN1), (0.0, way, 0.0))   # 손가락이 쥐는 곳(앞 끝 15 mm)의 가운데


POSES = [float(a) for a in range(0, 360, 15)]


@lru_cache(None)
def hand_table():
    out = {}
    (_, _), (_, _), (wk, rk) = weights()
    for mu in X.MUS:
        worst = {}
        for th in POSES:
            for way in (1.0, -1.0):
                T, F = drive(th, mu, way)
                if F is None:
                    return {m: {"잠김": math.inf} for m in X.MUS}
                a = -th * DEG                                          # 손잡이를 +x 로 놓은 좌표로
                c, sn = math.cos(a), math.sin(a)
                rot = lambda f: (c * f[0] - sn * f[1], sn * f[0] + c * f[1], 0.0)          # noqa: E731,B023
                got = X.turn_need(J_C, mu, hands(way), loads=[(rot(F), (CR, 0.0, (Z_PI0 + Z_PI1) / 2)), (rot((0.0, -wk)), (rk, 0.0, (Z_ARM0 + Z_ARM1) / 2))], torque=T)
                for k, val in got.items():
                    worst[k] = max(worst.get(k, 0.0), val)
        out[mu] = worst
    return out


def slide_lock():
    """관절과 미끄럼에서 돌림힘이 끝없이 커지기 시작하는 마찰: (값, 크랭크 각)"""
    worst = (4.0, 0.0)
    for th in POSES:
        m = X.first_lock(lambda mu: math.isfinite(drive(th, mu, 1.0)[0]), step=0.2)     # noqa: B023
        if m < worst[0]:
            worst = (m, th)
    return worst


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    sk_w = math.pi * d ** 3 / 32
    push = 10.0
    out = [("손잡이 꼬치(손잡이를 10 뉴턴으로 끝에서 밀 때, 핀 기둥 앞 끝에서 잼)", push * (Z_KN1 - Z_PP) / sk_w, X.LIM_SK),
           ("핀 기둥의 층 사이(손잡이를 10 뉴턴으로 끝에서 밀 때, 속 꼬치는 안 셈)", X.post_stress(push * (Z_KN1 - Z_PB), PIN_BR, K.FIT_D / 2), X.LIM_X),
           ("핀 기둥의 층 사이(막대 끝을 50 뉴턴으로 당길 때, 속 꼬치는 안 셈)", X.post_stress(H * ((Z_PI0 + Z_PI1) / 2 - Z_PB), PIN_BR, K.FIT_D / 2), X.LIM_X),
           ("핀 둔덕 밑동(손잡이를 10 뉴턴으로 끝에서 밀 때)", X.post_stress(push * (Z_KN1 - Z_ARM1), PB_R), X.LIM_X),
           ("핀 둔덕 밑동(막대 끝을 50 뉴턴으로 당길 때)", X.post_stress(H * ((Z_PI0 + Z_PI1) / 2 - Z_ARM1), PB_R), X.LIM_X),
           ("크랭크 축 꼬치(크랭크를 50 뉴턴으로 누를 때)", X.skewer(H, (Z_ARM0 + Z_BORE) / 2 - Z_REC, d, "외팔"), X.LIM_SK),
           ("실린더 축 꼬치(실린더를 50 뉴턴으로 누를 때, 둔덕 앞에서 잼)", X.skewer(H, (Z_FL0 + SK_AX - K.BOARD_T) / 2 - Z_BOSS, d, "외팔"), X.LIM_SK),
           ("묶음 꼬치(덮개를 50 뉴턴으로 옆으로 밀 때 두 개가 나눠 받음, 두 끝이 물림)", X.skewer(H / 2, Z_CV0 - Z_FL1, d, "틈"), X.LIM_SK),
           ("받침 꼬치(받침판을 옆으로 50 뉴턴으로 밀 때)", X.skewer(H, Z_PL / 2, d, "외팔"), X.LIM_SK),
           ("피스톤과 막대 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * LT / 4 / ((2 * ROD_HW - SLOT_W) * (Z_PI1 - Z_PI0) ** 2 / 6), X.LIM_P),
           ("크랭크 원판 앞뒤 굽힘(핀 자리를 10 뉴턴으로 누를 때)", 10.0 * CR / (ARM_W * (Z_ARM1 - Z_ARM0) ** 2 / 6), X.LIM_P)]
    for nm, w, t in (("막대 끝 눈", 2 * ROD_HW - 2 * (PIN_BR + 0.2), Z_PI1 - Z_PI0), ("핀 기둥", 2 * PIN_BR - K.FIT_D, Z_PP - Z_PIN0),
                     ("크랭크 축 통", 2 * HUB_R - K.TURN_D, Z_HUB - Z_ARM0), ("실린더 뒤판 축 구멍", 2 * CYL_HW - K.TURN_D, Z_FL1 - Z_FL0)):
        out.append((f"{nm} 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / (w * t), X.LIM_P))
    out.append(("위 둔덕 밑동(실린더를 50 뉴턴으로 누를 때)", X.post_stress(H * ((Z_FL0 + Z_FL1) / 2 - Z_PL), BOSS_R, K.FIT_D / 2), X.LIM_X))
    return out


def pulls():
    pl = plate_plan()
    x0, y0, x1, y1 = pl.bounds
    pts = [(O[0], O[1], Z_CV), *[(O[0], O[1] - v_, Z_CV) for v_ in CYL_V], (CC[0], CC[1], Z_KN1), (CC[0], CC[1] + CR, Z_KN1), (CC[0], CC[1] - CR, Z_KN1),
           *[(x, y, Z_PL) for x in (x0, x1) for y in (y0, y1)]]
    return X.anchor_pull(pl, [O, CC, *peg_xy()], {"받침판": pts})


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    plate_, hub, boss = arm_plans()
    out = {"실린더 뒤판": ("Y", fat(unary_union([floor_plan(), stud_plan()])), Z_CV0),
           "덮개": ("Y", fat(cover_plan()), Z_CV),
           "피스톤과 막대": ("R", fat(rod_plan()), Z_PI1),
           "크랭크 원판": ("K", fat(plate_), Z_ARM1),
           "크랭크": ("K", fat(unary_union([hub, boss])), Z_PB),
           "크랭크 핀 꼬치": ("K", fat(circ(K.SKEWER_D / 2, (CR, 0.0))), Z_PIN0 + SK_PIN),
           "손잡이": ("K", fat(circ(KNOB_R, (CR, 0.0))), Z_KN1),
           "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "받침판": ("fix", fat(plate_plan()), Z_PL),
           "실린더 축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, O)), -K.BOARD_T + SK_AX),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for h, c in zip(H_PEG, peg_xy()):
        out[f"꼬치 {h}"] = ("fix", fat(circ(K.SKEWER_D / 2, c)), -K.BOARD_T + SK_FIX)
    return out


def pinch_skip():
    why = "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)"
    return {frozenset(("피스톤과 막대", "크랭크")): why,
            frozenset(("피스톤과 막대", "손잡이")): "핀으로 이어진 짝: 손잡이는 통째로 핀 둘레 반지름 11 안",
            frozenset(("피스톤과 막대", "크랭크 핀 꼬치")): "핀으로 이어진 짝: 핀 꼬치는 핀 자리 그 자체",
            frozenset(("피스톤과 막대", "크랭크 원판")): why}


def poses_at(th):
    s = state(th)
    return {"Y": (s["g"], O), "R": (s["g"], s["P"]), "K": (th, CC)}


def loop_path():
    return X.Path("손잡이를 한 바퀴 돌림", lambda t, e: poses_at(t), 0.0, 360.0, "loop", hand=[("K", (CR, 0.0))], same="두 축 사이와 크랭크 반지름으로만 정해지고 뽑기 오차에 안 바뀜")


def tilt_play():
    """긴 홈과 꼬치의 헐거움만큼 실린더가 막대에 대해 따로 기우는 각(도)"""
    a = math.atan2((SLOT_W - K.SKEWER_D), V2 - V1) / DEG
    return {"Y": [(a, 0.0, 0.0), (-a, 0.0, 0.0)]}


WHY_PLAY = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=pinch_skip(), plays=tilt_play(), no_play={g: WHY_PLAY for g in "RK"}, rules=True, confirm=X.no_finger(finger_solids))


@lru_cache(None)
def pin_pinch():
    def bodies(e):
        all_ = pinch_bodies(e)
        return {"피스톤과 막대": ("R", all_["피스톤과 막대"][1].difference(circ(PIN_R)), all_["피스톤과 막대"][2]),
                "크랭크 원판": ("K", all_["크랭크 원판"][1].difference(circ(PIN_R, (CR, 0.0))), all_["크랭크 원판"][2]),
                "크랭크": ("K", all_["크랭크"][1].difference(circ(PIN_R, (CR, 0.0))), all_["크랭크"][2])}

    def fn(t, e):
        p = poses_at(t)
        return {"R": p["R"], "K": p["K"]}
    path = X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("K", (CR, 0.0))], same="두 축 사이와 크랭크 반지름으로만 정해짐")
    return X.Pinch(bodies, [path], no_play={g: WHY_PLAY for g in "RK"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def cyl_(t):
        g = state(t)["g"]
        return [np.array([*mv(Point(u, -v), g, O).coords[0], Z_CV + 0.05]) for u in (-4.5, 4.5) for v in np.arange(CYL_V[0] + 3, CYL_V[1] - 2, 5.0)]

    def tail_(t):
        s = state(t)
        return [np.array([*mv(Point(u, w), s["g"], s["P"]).coords[0], Z_PI1 + 0.05]) for u in (-6.0, 6.0) for w in np.arange(s["s"] - CYL_V[0] + 1.0, LT - 2.0, 3.0)]

    def rod_(t):
        s = state(t)
        return [np.array([*mv(Point(u, w), s["g"], s["P"]).coords[0], Z_PI1 + 0.05]) for u in (-6.5, 6.5) for w in np.arange(8.0, s["s"] - CYL_V[1] - 1.0, 3.0)]

    def crank_(t):
        return [np.array([CC[0] + r * math.cos(a), CC[1] + r * math.sin(a), Z_ARM1 + 0.05]) for r in (19.0, 27.0) for a in np.radians(range(0, 360, 30))]

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.5, 1.85, 5.2), (0.0, 1.75, 0.2), (0.0, 100.0, 20.0), 50.0)
    return X.seen({"실린더": cyl_, "막대 위 끝": tail_, "피스톤 막대": rod_, "크랭크": crank_}, solids, [float(a) for a in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_O, H_C, *H_PEG]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 받침판이 바닥판 위이고 구멍 둘레 살이 남음",
             all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and plate_plan().bounds[1] >= K.BASE_TOP + 16.0
             and all(box(-PL_HW, PL_Y[0], PL_HW, PL_Y[1]).contains(K.fit_hole(*c).buffer(K.MIN_WALL)) for c in (O, CC, *peg_xy())),
             f"실린더 축 {H_O}, 크랭크 축 {H_C}, 받침 {', '.join(H_PEG)}. 받침판 위 끝은 뒤판보다 {PL_Y[1] - K.BOARD_Y[1]:g} mm 높음")
    fine = [state(t / 2) for t in range(720)]
    gs, vs = [s["g"] for s in fine], [s["v"] for s in fine]
    rows.add("요점: 위 끝 축에 매단 실린더가 진자처럼 흔들리고 피스톤이 오르내리며 막대는 늘 실린더 축과 한 직선",
             abs(max(gs) - GMAX) < 0.01 and abs(min(gs) + GMAX) < 0.01 and GMAX >= 10 and max(vs) - min(vs) > 2 * CR - 0.01,
             f"실린더 기울기 좌우 {GMAX:.1f}도씩, 피스톤 오르내림 {max(vs) - min(vs):.1f} mm. 막대를 실린더와 같은 각으로 놓음(눈은 크랭크 핀)")
    tail = CYL_V[0] - max(vs)
    pin_lo = min(s["s"] - V2 for s in fine) - SLOT_W / 2 - SLOT_WS[0]
    pin_hi = SLOT_WS[1] - SLOT_W / 2 - max(s["s"] - V1 for s in fine)
    eye_gap = min(s["s"] for s in fine) - CYL_V[1] - KNOB_R
    rows.add("막대 위 끝이 늘 실린더 위로 나오고, 두 꼬치가 긴 홈 안, 실린더 아래 끝과 손잡이가 16 mm 넘게 떨어짐",
             tail >= 7.9 and pin_lo >= -0.01 and pin_hi >= -0.01 and eye_gap >= 17,
             f"위로 가장 적게 {tail:.1f} mm, 홈 끝 여유 {pin_lo:.1f}와 {pin_hi:.1f} mm, 가장 가까울 때 {eye_gap:.1f} mm(윤곽이 0.3 mm 커도 16 넘음)")
    rows.add("막대가 덮개와 뒤판 사이에서 안 빠짐: 두 꼬치가 긴 홈을 꿰고, 덮개와 뒤판이 긴 홈 가장자리를 앞뒤에서 덮음",
             CYL_HW - SLOT_W / 2 >= 2 and Z_CV0 - Z_PI1 >= 0.3 and Z_PI0 - Z_FL1 >= 0.3 and ROD_HW - CYL_HW >= 1.5,
             f"실린더 폭 {2 * CYL_HW:g}, 홈 폭 {SLOT_W:g}, 막대 폭 {2 * ROD_HW:g}, 앞뒤 틈 {Z_CV0 - Z_PI1:.1f}와 {Z_PI0 - Z_FL1:.1f} mm")
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t)}.items() if k not in ("손잡이", "크랭크 핀 꼬치")}
        worst = min(worst, X.finger_gap(state(t)["P"], KNOB_R, Z_KN1, others))
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", CR >= 18 and Z_KN1 >= Z_CV + 4 and worst[0] >= X.FING_NEED,
             f"반지름 {CR:g} mm, 앞 끝 {Z_KN1:g}(실린더 덮개 앞 {Z_CV:g}), 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = {**{f"반시계 {k}": v for k, v in X.turn_lock(J_C, hands(1.0)).items()}, **{f"시계 {k}": v for k, v in X.turn_lock(J_C, hands(-1.0)).items()}}
    lk = slide_lock()
    rows.add(*X.lock_row({"크랭크 축(손 힘의 비틀림)": tl, "핀과 피스톤 미끄럼(관절 마찰 3배)": {f"크랭크 {lk[1]:.0f}도": lk[0]}}))
    rows.add(*X.hand_row({"손잡이 돌리기(1 뉴턴 짐은 피스톤에)": hand_table()}))
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), "pin_pinch().run(0, 1)"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 실린더, 막대, 크랭크, 손잡이, 받침판, 꼬치, 뒤판, 바닥판")
    rows.pinch(pin_pinch().merge([J["pin_pinch().run(0, 1)"]]), f"손가락 끼임, 크랭크 핀으로 이어진 막대와 크랭크(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    rows.stress(stress_rows(), note="손잡이를 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pulls(), len(H_PEG) + 2)
    v, who, n = X.overlap(statics(), movers, [float(t) for t in range(0, 360, 10)], skip=[("뒤판", "바닥판")])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(TH0)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"실린더 뒤": X.first_stop(m["실린더 뒤판"], [S["받침판"]], b_), "실린더 앞(막대를 거쳐)": X.first_stop(m["실린더 뒤판"], [m["피스톤과 막대"]], f),
            "덮개 뒤": X.first_stop(m["덮개"], [m["실린더 뒤판"]], b_),
            "막대 앞": X.first_stop(m["피스톤과 막대"], [m["손잡이"]], f), "막대 뒤": X.first_stop(m["피스톤과 막대"], [m["크랭크"]], b_),
            "크랭크 앞": X.first_stop(m["크랭크"], [S["크랭크 고리"]], f), "크랭크 뒤": X.first_stop(m["크랭크"], [S["받침판"]], b_)}
    rows.add("안 빠짐: 턱, 고리, 손잡이가 앞뒤를 막음(실린더는 속의 막대가 손잡이에 걸려 앞으로 못 빠짐, 덮개는 묶음 꼬치의 끼움이 잡음, 0.05 mm 씩 옮겨 봄)",
             all(w > 0.02 and t < 1.2 for k, (t, w) in stop.items()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z, back = (0, 0, 1), (0, 0, -1)
    sub = X.assembly([m["실린더 뒤판"]], [("막대", m["피스톤과 막대"], z, 30), ("덮개", m["덮개"], z, 30), *((f"묶음 꼬치 {i}", m[f"묶음 꼬치 {i}"], z, 30) for i in (1, 2))])
    unit = m["실린더 뒤판"] + m["덮개"] + m["피스톤과 막대"] + m["묶음 꼬치 1"] + m["묶음 꼬치 2"]
    todo = [("받침판", S["받침판"], z, 30), *((f"받침 꼬치 {h}", S[f"받침 꼬치 {h}"], z, 30) for h in H_PEG),
            ("실린더 축", S["실린더 축 꼬치"], z, 30), ("크랭크 축", S["크랭크 축 꼬치"], z, 30),
            ("크랭크", m["크랭크"], z, 30), ("크랭크 고리", S["크랭크 고리"], z, 20), ("실린더 묶음", unit, z, 40), ("손잡이 꼬치", m["크랭크 핀 꼬치"], z, 30), ("손잡이", m["손잡이"], z, 30)]
    od = sub + X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(손에 들고 묶는 순서와 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"축": SK_AX - K.BOARD_T, "받침": SK_FIX - K.BOARD_T, "크랭크 핀": Z_PIN0 + SK_PIN, "묶음 꼬치": Z_DW0 + SK_DW}
    cover_ok = {"실린더 축": SK_AX - K.BOARD_T >= Z_FL0 + 5 and SK_AX - K.BOARD_T <= Z_PI0 - 0.5, "크랭크 축": Z_RING + 2.0 <= SK_AX - K.BOARD_T <= Z_PI0 - 0.5,
                "크랭크 핀": Z_PIN0 + SK_PIN - Z_KN0 >= 11.0 and Z_PP - Z_PIN0 >= 11.0 and Z_PIN0 + SK_PIN <= Z_KN1, "묶음 꼬치": Z_CV0 + 4 <= Z_DW0 + SK_DW <= Z_CV, "받침": SK_FIX - K.BOARD_T >= Z_PL + 1.5}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞으로 나온 꼬치 40 mm 이내, 고리와 부품에 끝까지 걸리고 지나가는 막대에 안 닿음",
             all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 40 and all(cover_ok.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()) + (". 틀림 " + ",".join(k for k, v_ in cover_ok.items() if not v_) if not all(cover_ok.values()) else ""))
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_ = [(int(m_[1]), int(m_[2])) for t_ in T[1:] for m_ in re.finditer(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts if "모델" not in t_)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"받침": ("#e7e5e4", "#57534e"), "통": ("#bfdbfe", "#1e3a8a"), "덮개": ("#93c5fd", "#1e3a8a"),
       "막대": ("#fde68a", "#92400e"), "크랭크": ("#bbf7d0", "#166534"), "손잡이": ("#fbcfe8", "#9d174d")}


def front(t):
    """앞에서 본 모양"""
    s = state(t)
    plate_, hub, boss = arm_plans()
    g, P = s["g"], s["P"]
    return {"받침": plate_plan(), "통": mv(floor_plan(), g, O), "덮개": mv(cover_plan(), g, O),
            "막대": mv(rod_plan(), g, P), "크랭크": mv(unary_union([plate_, hub, boss]), t, CC), "손잡이": mv(knob_plan(), 0, P)}


ASM = TH0


def draw_assembly():
    f = K.Fig(1100, 1300)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 돌리면 위 축에 매달린 실린더가 진자처럼 흔들리고, 막대가 실린더 속을 오르내려요. 점선은 가장 많이 기운 두 자세예요", "s", "start", px=True)
    f.at(560, 1240, 4.6)
    f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(-75, 0, 75, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    f.path(g["받침"], *COL["받침"], 1.2, 0.85)
    for sg in (-1, 1):
        f.path(mv(cyl_outer(), sg * GMAX, O), "none", "#1e3a8a", 1.0, 1.0, "5 4")
    for name, c in zip(H_PEG, peg_xy()):
        f.skewer_end(*c, name="")
        f.text(c[0] + (-9.5 if c[0] < 0 else 9.5), c[1] - 1.2, name, "hn")
    f.path(g["크랭크"], *COL["크랭크"], 1.2, 0.95)
    f.path(Point(*CC).buffer(K.RING_OD / 2, 48).difference(Point(*CC).buffer(K.RING_D / 2, 48)), "#e5e7eb", "#475569", 1.0)
    f.path(Point(*CC).buffer(HUB_R, 40), "none", COL["크랭크"][1], 0.9)
    f.skewer_end(*CC, name="")
    f.text(CC[0], CC[1] - 9.5, H_C, "hn")
    f.path(g["통"], *COL["통"], 1.3, 0.95)
    f.path(g["막대"], *COL["막대"], 1.2, 0.95)
    f.path(g["덮개"], *COL["덮개"], 1.0, 0.55)
    s = state(ASM)
    for q_ in stud_xy():
        f.path(Point(*mv(Point(*q_), s["g"], O).coords[0]).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 0.9)
    f.path(Point(*O).buffer(K.SKEWER_D / 2, 32), "none", "#1d4ed8", 1.4, 1.0, "2 2")
    f.text(O[0] + 12.0, O[1] - 1.2, H_O, "hn", "start")
    f.path(g["손잡이"], *COL["손잡이"], 1.4)
    f.path(Point(*s["P"]).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 0.9)
    f.arc_arrow(CC[0], CC[1], 29, 200, 330)
    f.arc_arrow(O[0], O[1], 55, 259, 281)
    f.arc_arrow(O[0], O[1], 55, 281, 259)
    q = lambda u, v_: mv(Point(u, -v_), s["g"], O).coords[0]                  # noqa: E731
    f.label(*q(-5, 36), -72, 135, "실린더(뒤판과 덮개)", "end")
    f.label(*q(-5, s["s"] - LT + 6), -72, 178, "피스톤 막대 위 끝", "end")
    f.label(*q(-5, (CYL_V[1] + s["s"]) / 2), -72, 105, "피스톤 막대", "end")
    f.label(s["P"][0] - 5, s["P"][1], -72, 85, "손잡이(크랭크 핀 끝)", "end")
    f.label(CC[0] + 6, CC[1] - 4, 70, 18, "크랭크 원판 · 멈춤 고리", "start")
    f.label(30, 190, 70, 200, "받침판(뒤판보다 위로 올라감)", "start")
    for i, t in enumerate((f"실린더가 좌우 {GMAX:.1f}도씩 흔들림", f"막대가 {2 * CR:g} mm 오르내림", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 1개")):
        f.text(20, 70 + 16 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1100, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"cylinder": (110, 280, 3.4), "cover": (240, 280, 3.4), "piston": (390, 360, 3.4), "plate": (810, 440, 3.2), "crank": (130, 690, 3.4), "knob": (320, 750, 4.0)}
    more = {"cylinder": [f"턱 폭 {RAIL_W:g}, 구멍 사이 {V2 - V1:g}"], "cover": [f"구멍 사이 {V2 - V1:g}"], "piston": [f"눈에서 위 끝까지 {LT:g}", f"긴 홈 폭 {SLOT_W:g}"],
            "crank": [f"구멍 사이 {CR:g}"], "knob": [f"지름 {2 * KNOB_R:g}"], "plate": [f"두께 {Z_PL:g}, 둔덕까지 {Z_BOSS:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 890, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.", "더 살 것은 없어요. 뽑을 부품은 하나씩 여섯 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s = state(ASM)
    up_c = mv(floor_plan(), 0, O)
    up_p = mv(rod_plan(), 0, (O[0], O[1] - s["s"]))
    up_v = mv(cover_plan(), 0, O)
    a1 = list(H_PEG)
    a2 = [*H_PEG, H_O, H_C]
    unit = [q["통"], q["막대"], q["덮개"]]
    base = [q["받침"]]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=a1),
        dict(cap=T[2], old=base, sk=[H_O, H_C], sk_old=a1),
        dict(cap=T[3], new=[up_c, up_p, up_v]),
        dict(cap=T[4], new=[q["크랭크"]], old=base, sk_old=a2),
        dict(cap=T[5], new=unit, old=[*base, q["크랭크"]], sk_old=a2),
        dict(cap=T[6], new=[q["손잡이"]], old=[*base, q["크랭크"], *unit], sk_old=a2),
        dict(cap=T[7], old=[*base, q["크랭크"], *unit, q["손잡이"]], sk_old=a2, spin=[(CC[0], CC[1], 30, 200, 320)],
             arrows=[(O[0] - 5, 100, O[0] - 30, 104), (O[0] + 5, 100, O[0] + 30, 104)]),
    ]
    return step_sheet(steps)


def step_sheet(steps):
    """공용 K.step_sheet 와 같은 꼴(뒤판 위로 높이 솟는 받침판과 막대가 안 잘리게 위를 비움)"""
    per_row, pw, top_mm = 4, 330, 248.0
    cols = K.COLS[2:19]
    xa, xb, ya, yb = K.hole(f"{cols[0]}1")[0] - 7, K.hole(f"{cols[-1]}1")[0] + 7, K.hole("A1")[1] - 7, K.hole("A15")[1] + 7
    sc = (pw - 60) / (xb - xa)
    head = 26 + (top_mm - ya) * sc + 24
    caps = [K._wrap(st["cap"], int((pw - 16) / 11.5)) for st in steps]
    rows_ = [range(r, min(len(steps), r + per_row)) for r in range(0, len(steps), per_row)]
    phs = [head + max(len(caps[k]) for k in ks) * 15 + 14 for ks in rows_]
    W, top = per_row * pw + (per_row + 1) * 12, 60
    f = K.Fig(W, top + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서", "h", "start", px=True)
    f.text(16, 48, "주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).", "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        px, py = 12 + (k % per_row) * (pw + 12), top + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{phs[r_]}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        f.at(px + 36 - xa * sc, py + 26 + top_mm * sc, sc)
        f.path(box(xa, ya, xb, yb), "#e8d3b0", "#9a7b4f", 1.0)
        for c in cols:
            for j in range(1, 16):
                f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.5)
        for c in cols:
            f.text(K.hole(f"{c}1")[0], ya - 6, c, "n")
        for j in range(1, 16):
            f.text(xa - 4, K.hole(f"A{j}")[1] - 1.2, str(j), "n")
        for g in st.get("old", []):
            f.path(g, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 16), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(g, 0.95)
        for h in st.get("sk", []):
            x, y = K.hole(h)
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            f.raw(f'<text x="{f.xy(x, y)[0]:.1f}" y="{f.xy(x, y)[1] - 7:.1f}" text-anchor="middle" font-size="10.5" '
                  f'font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for x0, y0, x1, y1 in st.get("arrows", []):
            f.line(x0, y0, x1, y1, "arr", False, True)
        for cx, cy, r, a0, a1 in st.get("spin", []):
            f.arc_arrow(cx, cy, r, a0, a1)
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{py + head + 6 + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=18), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("plate", S["받침판"]), *[sk_(SK_FIX, h, S[f"받침 꼬치 {h}"]) for h in H_PEG]]),
        dict(text=T[2], add=[sk_(SK_AX, H_O, S["실린더 축 꼬치"]), sk_(SK_AX, H_C, S["크랭크 축 꼬치"])]),
        dict(text=T[3], add=[pr("cylinder", m["실린더 뒤판"]), pr("piston", m["피스톤과 막대"]), pr("cover", m["덮개"]),
                             *[sk_(SK_DW, "실린더 묶음", m[f"묶음 꼬치 {i}"]) for i in (1, 2)]]),
        dict(text=T[4], add=[pr("crank", m["크랭크"]), dict(kind="ring", t=2, solid=S["크랭크 고리"])]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[sk_(SK_PIN, "핀 기둥", m["크랭크 핀 꼬치"]), pr("knob", m["손잡이"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
