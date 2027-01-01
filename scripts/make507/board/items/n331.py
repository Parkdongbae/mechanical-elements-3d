# 331 홈 십자머리 기관 — 출력만으로 만들기
# 바퀴(플라이휠)를 돌리면 바퀴의 핀에 끼운 상자 B 가 십자머리 A 의 가로 홈을 좌우로 오가고, 십자머리와 피스톤 막대 C 는 위아래로만 곧게 오가요.
# 원본: src/mm507/models/m331.ts, 설계표 docs/mm507-sheets/331.md. 원본과 다른 것은 GUIDE["simplify"].
# 기둥 안내 D: 솟은 벽 없이, 십자머리 두 끝의 좁은 긴 홈(손가락이 못 듦)을 기둥 자리의 꼬치 둘씩에 걸어 곧게 오르내리게 함(279 의 꼴을 세움).
# 기둥은 십자머리 「뒤」의 넓고 납작한 판이라 십자머리 가장자리가 스치는 옆벽이 없음. 가로 홈 앞에는 따로 뽑아 끼우는 세로 창살.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 크랭크 각 th(도, 반시계가 +) 하나로 정해짐.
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

NO = 331
NAME = "홈 십자머리 기관"
MODEL = "m331"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K9"                                                # 크랭크(바퀴) 축
H_G = {-1: ["E6", "E10"], 1: ["Q6", "Q10"]}                # 기둥 안내 꼬치(마개를 씀)
H_PEG = ["D1", "R1", "K2", "D15", "R15", "K15"]                         # 본(기둥 판)을 붙드는 짧은 꼬치
GH = [*H_G[-1], *H_G[1]]
C = K.hole(H_C)                                            # (0, 100)
PIN_X = K.hole(H_G[1][0])[0]                               # 60
PY_LO, PY_HI = K.hole(H_G[1][0])[1], K.hole(H_G[1][1])[1]  # 70, 110
R = 18.0                                                   # 크랭크 반지름
RD = 40.0                                                  # 바퀴 반지름
HOLE_R = RD + 0.8                                          # 기둥 판의 둥근 바퀴 구멍(바퀴와 같은 가운데)
BW, BH = 11.0, 7.0                                         # 상자 반너비, 반높이
SH = BH + 0.3                                              # 가로 홈 반높이
SW = BW + R + 1.5                                          # 가로 홈 반너비
FW, FH = SW + 10.0, SH + 8.0                               # 틀 반너비, 반높이
NBAR, BAR_W, BAR_T = 5, 5.0, 5.0                           # 창살: 개수, 너비, 두께
OPEN = (2 * SW - NBAR * BAR_W) / (NBAR + 1)                # 창살 칸
ARM_H = 10.0                                               # 틀과 끝 판을 잇는 팔의 반높이
THICK_X = PIN_X - (K.TURN_D / 2 + 8.6) + 1.0               # 두꺼운 팔의 끝(얇은 끝 판에 1 mm 겹침)
RAIL = 8.6                                                 # 긴 홈 양옆 살
END_X0, END_X1 = PIN_X - K.TURN_D / 2 - RAIL, PIN_X + K.TURN_D / 2 + RAIL
SL = 0.6                                                   # 긴 홈 끝의 여유
SLOT_Y0, SLOT_Y1 = PY_LO - (C[1] + R) - SL, PY_HI - (C[1] - R) + SL      # 긴 홈 두 끝 둥근 자리 가운데(십자머리 좌표)
END_Y0, END_Y1 = -55.0, 35.0                               # 끝 판의 아래, 위
ROD_W = 28.0                                               # 피스톤 막대 너비
ROD_L = 58.0                                               # 홈 가운데에서 막대 아래 끝까지
TICK_DEG = (-90, -60, -30, 0, 30, 60, 90)
TICK_Y = [-R * math.sin(a * DEG) for a in TICK_DEG]        # 눈금 자리(십자머리 좌표): 가리킴 높이 = 축 높이
LINE_R, DIMPLE_R = (33.0, 36.4), 30.0
PEG_D, PEG_HOLE, PEG_X, PEG_L = 4.9, 5.0, SW + 5.0, 6.0     # 창살의 끼움 핀
PAN_X, PAN_Y1 = 80.0, 172.0

# ═════════════════ 앞뒤 ═════════════════
DZ = (0.6, 9.0)                                            # 바퀴
CB_R, CB_Z = 5.8, 6.8                                      # 바퀴 앞의 고리 자리
PAN_Z = 9.0                                                # 본 앞면
TZ = (9.6, 16.6)                                           # 십자머리 두꺼운 부분(틀, 팔, 막대)
END_Z = (TZ[0], TZ[0] + 5.0)                               # 끝 판(얇게: 꼬치가 휘는 길이를 줄임)
BZ = (9.6, 16.0)                                           # 상자(앞은 창살)
BAR_Z = (TZ[1], TZ[1] + BAR_T)                             # 창살(따로 뽑아 끼움)
CAP_Z = (END_Z[1] + 0.6, END_Z[1] + 11.6)                  # 마개
CAP_R, CAP_HOLE = 6.0, 9.0
SK_AX, SK_G, SK_PIN, SK_PEG = 15, 30, 15, 15
AX_END = -K.BOARD_T + SK_AX                                # 9
G_END = -K.BOARD_T + SK_G                                  # 24
PIN_END = DZ[0] + SK_PIN                                   # 15.6
PEG_END = -K.BOARD_T + SK_PEG                              # 9
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def move(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)) if deg else g, x, y)


def rounded(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def pin_pos(th):
    return (C[0] + R * math.cos(th * DEG), C[1] + R * math.sin(th * DEG))


def head_pos(th):
    return (C[0], C[1] + R * math.sin(th * DEG))


ASM = 30.0
POSES = [float(v) for v in range(0, 360, 10)] + [45.0, 135.0, 225.0, 315.0]
YC_LO, YC_HI = C[1] - R, C[1] + R


# ═════════════════ 평면 윤곽 ═════════════════
def slot_plan():
    return box(-SW, -SH, SW, SH)


def grill_plan():
    """앞 창살: 테두리와 세로 살 다섯이 한 몸. 칸은 홈 위아래 끝까지만"""
    x = [-SW + k * (BAR_W + OPEN) for k in range(NBAR + 1)]
    return rounded(-FW, -FH, FW, FH, 4.0).difference(unary_union([rounded(v, -SH, v + OPEN, SH, 1.0) for v in x]))


def peg_holes():
    return unary_union([circ(PEG_HOLE / 2, (s * PEG_X, 0.0), 64) for s in (-1, 1)])


def guide_slots():
    return unary_union([LineString([(s * PIN_X, SLOT_Y0), (s * PIN_X, SLOT_Y1)]).buffer(K.TURN_D / 2, 32) for s in (-1, 1)])


def ticks():
    """오른 끝 판 바깥 가장자리의 세모 홈"""
    return unary_union([Polygon([(END_X1 + 0.5, y - w), (END_X1 + 0.5, y + w), (END_X1 - 3.0, y)]) for a, y in zip(TICK_DEG, TICK_Y) for w in [1.6 if a == 0 else 0.9]])


def thick_outline():
    """틀, 두 팔, 피스톤 막대"""
    return unary_union([rounded(-FW, -FH, FW, FH, 5.0), box(-THICK_X, -ARM_H, THICK_X, ARM_H), rounded(-ROD_W / 2, -ROD_L, ROD_W / 2, -FH + 6.0, 3.0)])


def end_outline():
    return unary_union([rounded(END_X0, END_Y0, END_X1, END_Y1, 4.0), affinity.scale(rounded(END_X0, END_Y0, END_X1, END_Y1, 4.0), -1, 1, origin=(0, 0))])


def thick_plan():
    return thick_outline().difference(unary_union([slot_plan(), peg_holes()]))


def end_plan():
    return end_outline().difference(unary_union([guide_slots(), ticks()]))


def head_front():
    """앞에서 본 십자머리(창살 빼고)"""
    return unary_union([thick_outline().difference(slot_plan()), end_plan()])


def box_outline():
    return rounded(-BW, -BH, BW, BH, 1.2)


def box_mark():
    """상자 앞면의 기름 구멍 표시"""
    return unary_union([circ(1.6, (s * 7.0, 0.0), 32) for s in (-1, 1)])


def crank_groove():
    """바퀴 앞면에 얕게 판 크랭크 팔 모양(축에서 핀까지)"""
    return LineString([(0, 0), (R, 0)]).buffer(7.0, 32)


def spokes():
    """바퀴살처럼 보이게 하는 얕은 자리 셋(크랭크 팔 쪽은 비움)"""
    ang = lambda r, d: (r * math.cos(d * DEG), r * math.sin(d * DEG))              # noqa: E731
    return unary_union([Polygon([ang(11.0, a + d) for d in range(-28, 29, 4)] + [ang(22.0, a + d) for d in range(36, -37, -4)]) for a in (90, 180, 270)])


def disc_lines():
    out = []
    for j in range(12):
        a = (90 + 30 * j) * DEG
        w = 3.0 if j == 0 else 1.2
        out.append(LineString([(LINE_R[0] * math.cos(a), LINE_R[0] * math.sin(a)), (LINE_R[1] * math.cos(a), LINE_R[1] * math.sin(a))]).buffer(w / 2, 8))
    return unary_union(out)


def dimples():
    return [(DIMPLE_R * math.cos((105 + 30 * j) * DEG), DIMPLE_R * math.sin((105 + 30 * j) * DEG)) for j in range(12)]


def panel_outline():
    return rounded(-PAN_X, K.BASE_TOP, PAN_X, PAN_Y1, 3.0).union(box(-PAN_X, K.BASE_TOP, PAN_X, K.BASE_TOP + 4))


def panel_holes():
    return [*(K.hole(h) for h in GH), *(K.hole(h) for h in H_PEG)]


def panel_plan():
    """두 기둥 D, 아래턱, 들보가 한 판. 가운데 둥근 구멍에서 바퀴가 돎(바퀴 앞면과 판 앞면이 같은 높이)"""
    return panel_outline().difference(circ(HOLE_R, C, 240))


def cyl_lines():
    """아래턱에 새긴 실린더: 옆벽 두 줄과 밑. 위쪽은 바퀴에 가려 그리지 않음"""
    L = lambda a, b, w: LineString([a, b]).buffer(w / 2, 8)                        # noqa: E731
    return unary_union([L((-18.0, 18.0), (-18.0, 59.0), 1.6), L((18.0, 18.0), (18.0, 59.0), 1.6), L((-23.0, 18.0), (23.0, 18.0), 2.4)])


def pointer_lines():
    """바퀴 줄을 읽는 표(들보)와 눈금을 읽는 표(오른쪽 기둥)"""
    top = LineString([(0.0, C[1] + HOLE_R + 3.5), (0.0, C[1] + HOLE_R + 9.0)]).buffer(1.0, 8)
    side = LineString([(END_X1 + 1.2, C[1]), (PAN_X - 3.5, C[1])]).buffer(0.8, 8)
    return top, side


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_plan(), 0.0, PAN_Z)
    top, side = pointer_lines()
    m -= K.prism(unary_union([cyl_lines(), top, side]), PAN_Z - 0.8, PAN_Z + 1)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def disc_local():
    m = cyl(RD, *DZ, n=240)
    m -= cyl(K.TURN_D / 2, DZ[0] - 1, DZ[1] + 1, n=64)
    m -= cyl(CB_R, CB_Z, DZ[1] + 1, n=64)
    m -= cyl(K.FIT_D / 2, DZ[0] - 1, DZ[1] + 1, (R, 0.0), 64)
    for c in dimples():
        m -= cyl(3.5, DZ[1] - 1.2, DZ[1] + 1, c, 48)
    return m - K.prism(unary_union([disc_lines(), crank_groove(), spokes()]), DZ[1] - 0.8, DZ[1] + 1)


@lru_cache(None)
def head_local():
    return K.prism(thick_plan(), *TZ) + K.prism(end_plan(), *END_Z)


@lru_cache(None)
def grill_local():
    m = K.prism(grill_plan(), *BAR_Z)
    for s in (-1, 1):
        m += cyl(PEG_D / 2, BAR_Z[0] - PEG_L, BAR_Z[0] + 0.01, (s * PEG_X, 0.0), 48)
    return m


@lru_cache(None)
def box_local():
    m = K.prism(box_outline(), *BZ) - cyl(K.TURN_D / 2, BZ[0] - 1, BZ[1] + 1, n=64)
    return m - K.prism(box_mark(), BZ[1] - 0.6, BZ[1] + 1)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z[1] - CAP_Z[0]) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE, n=64)


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


def disc_at(th):
    return disc_local().rotate((0, 0, th)).translate((C[0], C[1], 0))


def head_at(th):
    x, y = head_pos(th)
    return head_local().translate((x, y, 0))


def grill_at(th):
    x, y = head_pos(th)
    return grill_local().translate((x, y, 0))


def box_at(th):
    x, y = pin_pos(th)
    return box_local().translate((x, y, 0))


def pin_at(th):
    return sk(pin_pos(th), DZ[0], PIN_END)


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "바퀴 축 꼬치": sk(C, -K.BOARD_T, AX_END), "축 고리": ring_solid(C, CB_Z, CB_Z + 2.0)}
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, PEG_END)
    for h in GH:
        d[f"안내 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, G_END)
        d[f"안내 마개 {h}"] = cap_solid().translate((*K.hole(h), CAP_Z[0]))
    return d


def movers(th):
    return {"돌림 바퀴": disc_at(th), "크랭크 핀": pin_at(th), "상자": box_at(th), "십자머리": head_at(th), "창살": grill_at(th)}


# ═════════════════ 끼임 ═════════════════
SAME = "십자머리와 상자 자리는 바퀴에 꼭 끼운 핀 자리로만 정해져 윤곽 오차에 안 바뀜(놀음은 따로 줌)"


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 96))                                           # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "본": ("fix", fat(panel_outline()), PAN_Z),       # 바퀴 구멍은 앞면 높이가 같은 바퀴로 막혀 있어(틈 0.8) 평평한 바닥으로 봄
            "축 고리": ("fix", d(C, K.RING_OD / 2), CB_Z + 2.0),
            "안내 마개 넷": ("fix", unary_union([d(K.hole(h), CAP_R) for h in GH]), CAP_Z[1]),
            "돌림 바퀴": ("disc", fat(circ(RD, n=360)), DZ[1]),
            "십자머리와 창살": ("head", fat(unary_union([head_front(), grill_plan()])), TZ[1]),
            "상자": ("box", fat(box_outline()), BZ[1])}


def fn_path(th, e):
    return {"disc": (th, C), "head": (0.0, head_pos(th)), "box": (0.0, pin_pos(th))}


def paths():
    """바퀴를 돌리든 십자머리·막대를 밀든 움직임은 같음. 손 자리를 따로 주지 않아 무리마다 가장 먼 점(힘이 가장 세게 나오는 쪽)으로 셈"""
    return [X.Path("바퀴를 돌리거나 십자머리를 밀기", fn_path, 0.0, 360.0, "loop", same=SAME)]


def pinch_plays():
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]       # noqa: E731
    p = (K.TURN_D - K.SKEWER_D) / 2
    return {"disc": ends(p, p), "head": ends(p, SH - BH + p), "box": ends(p, p)}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(t % 360.0).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=pinch_plays(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="331-panel.stl", label="기둥 판(두 기둥 D, 아래턱, 들보가 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 금이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="331-wheel.stl", label="플라이휠(돌림 바퀴)", count=1, make=lambda: flat_make(disc_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 쪽이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="331-crosshead.stl", label="십자머리 A(가로 홈과 피스톤 막대 C 가 한 몸)", count=1, make=lambda: flat_make(head_local()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움"),
    dict(file="331-grill.stl", label="홈 앞 창살(끼움 핀 2개)", count=1, make=lambda: flat_make(grill_local().rotate((180, 0, 0))),
         pose="넓은 앞면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움"),
    dict(file="331-box.stl", label="미끄럼 상자 B", count=1, make=lambda: flat_make(box_local()),
         pose="표시 홈이 위로 가게 눕혀 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움, 눈에 띄는 색"),
    dict(file="331-cap.stl", label="안내 마개", count=4, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_G, count=4, use="기둥 안내 꼬치(십자머리가 걸려 오르내림, 마개를 씀)", at=list(GH)),
    dict(len=SK_PEG, count=8, use="기둥 판 붙들기 6개, 바퀴 축 1개, 크랭크 핀 1개", at=[*H_PEG, H_C, "돌림 바퀴"]),
]
RINGS = {2: 1}
BUY = []
CUT_TXT = f"{SK_G} mm 꼬치 4개, {SK_PEG} mm 꼬치 8개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="플라이휠의 크랭크 핀은 둥글게 돌아요. 핀에 끼운 상자 B는 십자머리 A의 가로 홈 속에 있어서, 핀이 좌우로 가는 만큼은 홈 속을 미끄러지며 흘려보내고, "
              "위아래로 가는 만큼만 홈 벽을 밀어요. 그래서 십자머리와 피스톤 막대 C는 위아래로만 곧게 오가요. 가운데에서 벗어난 높이는 크랭크 반지름에 sin(크랭크 각)을 곱한 값이에요. "
              "연결 막대 없이 도는 운동과 곧은 운동이 서로 바뀌어요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 기둥 판을 바닥판에 세워 뒤판에 대고, {SK_PEG} mm 꼬치 6개를 {', '.join(H_PEG)} 구멍에 앞 끝이 판과 나란해지게 꽂아요.",
        f"{SK_G} mm 꼬치 4개를 {', '.join(GH)} 구멍에 뒤판 뒷면까지 꽂아요. 두 기둥 자리에 둘씩 위아래로 서요. 이 꼬치들이 기둥 안내 D예요.",
        f"{SK_PEG} mm 꼬치 1개를 {H_C} 구멍(바퀴 축)에 꽂아요. 또 {SK_PEG} mm 꼬치 1개를 플라이휠의 작은 구멍에 뒷면과 꼭 맞게 끼워 크랭크 핀을 만들어요. 바퀴를 축에 끼우고 2 mm 고리를 앞의 오목한 자리에 눌러 넣어요. 바퀴가 술술 돌아야 해요.",
        "상자 B의 구멍을 크랭크 핀에 끼워요. 표시 홈이 앞을 보고, 가로로 길게 눕혀요.",
        "창살의 핀 2개를 십자머리 A의 구멍에 꾹 눌러 끼워 한 덩이로 만들고 앞에서 끼워요. 양 끝의 긴 홈은 위아래 꼬치 둘에, 가운데 가로 홈은 상자 B에 씌워요. 꼬치 끝 네 곳에 안내 마개를 눌러요. 십자머리가 술술 움직일 만큼만 눌러요.",
        "바퀴의 가장 굵은 줄을 위쪽 표에 맞추면 오른쪽 가리킴에 가운데의 굵은 눈금이 와요. 위아래의 손끝 홈에 손가락을 대고 바퀴를 줄 하나(30도)씩 돌리며 가리킴이 어느 눈금에 오는지 견줘 봐요.",
    ],
    ask=["바퀴를 줄 하나씩 같은 만큼 돌리는데, 십자머리가 옮겨 가는 높이는 늘 같을까요? 어디에서 가장 많이 옮겨 가고 어디에서 거의 안 움직일까요?",
         "거꾸로 십자머리를 밀어 바퀴를 돌릴 때, 가장 위와 가장 아래에서는 왜 잘 안 돌아갈까요? 진짜 기관의 플라이휠은 여기서 무슨 일을 할까요?"],
    simplify=[
        "증기(김)는 넣지 않아요. 진짜 기관에서는 증기가 피스톤을 밀지만 여기서는 바퀴를 손으로 돌려요. 실린더는 바퀴 아래 판에 새긴 금(옆벽과 밑)뿐이고 위 덮개와 누르개는 바퀴에 가려 그리지 않았어요. 피스톤은 따로 없고 막대 C의 아래 끝이 실린더 금 속을 오르내려요.",
        "원래 그림의 기둥 안내 D, D는 기둥 안쪽의 홈이에요. 여기서는 손가락이 끼지 않게 솟은 벽을 없애고, 십자머리 두 끝의 좁은 긴 홈을 기둥에 꽂은 꼬치에 걸었어요. 이 꼬치가 기둥 안내 구실을 해요.",
        "손가락이 홈에 끼지 않도록 가로 홈 앞에 세로 창살(따로 뽑아 끼움)을 두었어요. 원래 그림의 홈은 앞이 열려 있어요.",
        "원래 그림의 개뼈 모양 크랭크 팔은 둥근 바퀴 앞면에 얕게 판 모양으로 보이고, 바퀴살은 얕은 무늬예요.",
        "원래 그림의 X 자 버팀대, 들보 위의 박공 장식, 글자는 만들지 않았어요.",
        "플라이휠은 원래 그림처럼 아주 크지 않고, 아래의 실린더 그림이 보이도록 반지름 40 mm로 했어요.",
        "눈금과 가리킴 표, 바퀴의 줄은 움직인 높이를 견주려고 더한 것이에요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 손을 놓으면 십자머리가 제 무게로 내려가며 바퀴가 돌 수 있어요(아래 끝에서도 손가락이 들어갈 틈이 남아요). "
         "십자머리나 막대를 앞으로 세게 당기면 마개가 빠질 수 있어요. 빠지면 다시 끼우고, 자꾸 빠지면 순간접착제를 아주 조금 써요(어른과 함께). 십자머리만 밀 때 가장 위나 아래에서는 바퀴가 돌지 않아요. 그때는 바퀴를 돌려요. "
         "창살의 핀이 헐거우면 순간접착제를 아주 조금 써요(어른과 함께). 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 부러짐 ═════════════════
def mass_g(m):
    """속까지 꽉 채웠을 때의 무게 g"""
    return float(m.volume()) * RHO


def fall():
    """손을 놓아 가장 위에서 가장 아래로 떨어질 때: (무게 N, 떨어지는 높이, 손가락 힘 N)"""
    W = (mass_g(head_local()) + mass_g(grill_local()) + mass_g(box_local())) * G9
    h, d = 2 * R, 4.0                                                           # 손가락이 16 에서 12 까지 눌리는 거리
    return W, h, W * (h + d) / d


L_G = sum(END_Z) / 2 - PAN_Z                                                    # 기둥 판 앞에서 끝 판 가운데까지
Y_ROD = YC_LO - ROD_L                                                           # 막대 아래 끝이 가장 낮을 때
F_SIDE = X.HOLD * (PY_HI - Y_ROD) / (PY_HI - PY_LO)                             # 막대 끝을 옆으로 밀 때 아래 꼬치들의 힘


def cap_pull():
    """막대 아래 끝을 앞으로 50 N 당길 때(가장 나쁜 높이) 마개 하나에 걸리는 가장 큰 힘. 끝 판 위 끝이 기둥 판에 닿아 받친다고 봄"""
    worst = 0.0
    for yc in np.linspace(YC_LO, YC_HI, 13):
        top, yr = yc + END_Y1, yc - ROD_L
        arms = [top - PY_LO, top - PY_HI]
        k = X.HOLD * (top - yr) / (2 * sum(a * a for a in arms))
        worst = max(worst, k * max(arms))
    return worst


def stress_rows():
    H = X.HOLD
    T = TZ[1] - TZ[0]
    Te = END_Z[1] - END_Z[0]
    zin = lambda h, t: (t * h ** 3 - max(t - 2 * X.SKIN, 0) * max(h - 2 * X.WALL, 0) ** 3) / (6 * h)        # noqa: E731
    zout = lambda w, t: (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)      # noqa: E731
    span = PY_HI - PY_LO
    M_rod = H * (ROD_L - FH)
    end_w = END_X1 - END_X0
    z_end = Te * (end_w ** 3 - K.TURN_D ** 3) / (6 * end_w)
    d_pin = (C[1] + R) - PY_LO - ARM_H                                          # 아래 꼬치가 팔에서 가장 멀 때
    alpha, ah = 0.23, 2 * ARM_H
    tau = (H * ROD_L / 2) / (alpha * ah * T ** 2)
    bar_L = 2 * SH
    return [("크랭크 핀(바퀴를 붙잡고 십자머리를 50 뉴턴으로 밂: 바퀴 앞면에서 상자 가운데까지)", X.skewer(H, sum(BZ) / 2 - DZ[1], K.SKEWER_D, "외팔"), X.LIM_SK),
            ("바퀴 축 꼬치(바퀴를 옆으로 50 뉴턴)", X.skewer(H, sum(DZ) / 2, K.SKEWER_D, "외팔"), X.LIM_SK),
            (f"안내 꼬치 하나만 닿을 때(막대 아래 끝을 옆으로 50 뉴턴, 지렛대로 {F_SIDE:.0f} 뉴턴, 기둥 판 앞에서 끝 판 가운데까지 {L_G:.1f} mm)", X.skewer(F_SIDE, L_G, K.SKEWER_D, "외팔"), X.LIM_SK),
            (f"안내 꼬치 둘이 나눌 때(같은 힘)", X.skewer(F_SIDE / 2, L_G, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("피스톤 막대 C 뿌리(아래 끝을 앞뒤로 50 뉴턴)", M_rod / zout(ROD_W, T), X.LIM_P),
            ("피스톤 막대 C 뿌리(아래 끝을 옆으로 50 뉴턴)", M_rod / zin(ROD_W, T), X.LIM_P),
            ("두 팔의 비틀림(막대 아래 끝을 앞으로 50 뉴턴, 두 팔이 나눔, 비틀림 응력에 1.73 곱함)", math.sqrt(3) * tau, X.LIM_P),
            ("끝 판(두 꼬치 가운데를 앞으로 50 뉴턴, 홈 양옆 두 살)", H * span / 4 / (2 * zout(RAIL, Te)), X.LIM_P),
            ("끝 판 바깥 살(두 꼬치 가운데를 안쪽으로 50 뉴턴, 살 하나만)", H * span / 4 / zin(RAIL, Te), X.LIM_P),
            ("끝 판 뿌리(꼬치 하나가 옆 힘을 다 받을 때 팔에서 꼬치까지 굽힘)", F_SIDE * d_pin / z_end, X.LIM_P),
            ("창살 하나(한가운데를 뾰족한 것으로 50 뉴턴, 두 끝이 틀과 한 몸)", H * bar_L / 8 / (BAR_W * BAR_T ** 2 / 6), X.LIM_P),
            ("창살 하나(같은 힘, 두 끝이 물리지 않고 얹히기만 한다고 나쁘게 봄)", H * bar_L / 4 / (BAR_W * BAR_T ** 2 / 6), X.LIM_P),
            ("홈 위아래 벽(가운데를 50 뉴턴, 두 끝이 물림)", H * (2 * SW) / 8 / zin(FH - SH, T), X.LIM_P),
            ("상자 구멍 벽 눌림(50 뉴턴)", H / (K.SKEWER_D * (PIN_END - BZ[0])), X.LIM_P),
            ("창살 끼움 핀(핀 2개가 옆 힘 50 뉴턴을 나눔)", H / 2 / (math.pi * PEG_D ** 2 / 4), X.LIM_X)]


def anchors():
    pts = {"창살": [(s * FW, y + e, BAR_Z[1]) for s in (-1, 1) for y in (YC_LO, YC_HI) for e in (-FH, FH)],
           "막대 아래 끝": [(0.0, y - ROD_L, TZ[1]) for y in (YC_LO, YC_HI)],
           "끝 판 위아래 끝": [(s * PIN_X, y + e, END_Z[1]) for s in (-1, 1) for y in (YC_LO, YC_HI) for e in (END_Y0, END_Y1)],
           "안내 마개": [(*K.hole(h), CAP_Z[1]) for h in GH]}
    return X.anchor_pull(panel_outline(), panel_holes(), pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def box_(th):
        x, y = pin_pos(th)
        return [np.array((x + dx, y + dy, BZ[1] + 0.05)) for dx in np.linspace(-9.5, 9.5, 11) for dy in (-5.0, -3.5, 3.5, 5.0)]

    def head_(th):
        x, y = head_pos(th)
        return [np.array((x + v, y + dy, TZ[1] + 0.05)) for v in (-45.0, -43.0, 43.0, 45.0) for dy in (-7.0, 7.0)] \
            + [np.array((x + v, y - dy, TZ[1] + 0.05)) for v in (-9.0, 0.0, 9.0) for dy in (22.0, 34.0, 44.0, 54.0)]

    def disc_(th):
        pts = []
        for j in range(12):
            a = (90 + th + 30 * j) * DEG
            for r in (33.4, 34.7, 36.0):
                pts.append(np.array((C[0] + r * math.cos(a), C[1] + r * math.sin(a), DZ[1] - 0.75)))
        return pts

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n != "뒤판"]
    eye = X.model_eye((0.0, 1.62, 6.0), (0.0, 1.62, 0.0), (0.0, 81.0, TZ[1]), 50.0)
    return X.seen({"상자 B": box_, "십자머리 A와 막대 C": head_, "바퀴 눈금 줄": disc_}, solids, [float(v) for v in range(0, 360, 30)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_C, *H_PEG, *GH]
    ext = []
    for th in POSES:
        ext.append(move(unary_union([head_front(), grill_plan()]), *head_pos(th)).bounds)
        ext.append(circ(RD, C).bounds)
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 것은 바닥판 윗면에서 15 mm 이상 위이고 뒤판 안, 기둥 판은 바닥판 위",
             all(K.name_of(*K.hole(h)) == h for h in holes) and e[1] - K.BASE_TOP >= 15.9 and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[3] <= K.BOARD_Y[1] + 1e-6
             and panel_outline().bounds[1] >= K.BASE_TOP - 1e-6 and all(panel_plan().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes()),
             f"바퀴 축 {H_C}, 안내 꼬치 {', '.join(GH)}, 판 꼬치 {', '.join(H_PEG)}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm(바닥판 윗면 {K.BASE_TOP:g})")
    table = []
    for th in (0, 30, 60, 90, 180, 270):
        table.append(f"{th}도 높이 {head_pos(th)[1] - C[1]:.1f}, 상자 가로 {pin_pos(th)[0]:.1f}")
    inside = max(float(move(box_outline(), *pin_pos(th)).difference(move(slot_plan(), *head_pos(th))).area) for th in POSES)
    rows.add("요점: 상자 B 가운데는 핀, 상자는 가로 홈 안에서 좌우로 오가고, 십자머리는 위아래로만 반지름 18 곱하기 sin(크랭크 각)만큼 오르내림(폭 36 mm)",
             inside < 1e-6 and all(abs(head_pos(th)[0] - C[0]) < 1e-9 for th in POSES) and abs(max(head_pos(t)[1] for t in POSES) - min(head_pos(t)[1] for t in POSES) - 36) < 1e-6,
             f"홈 밖으로 나간 상자 {inside:.3f} 제곱 mm. " + "; ".join(table))
    open_max = OPEN + 0.6
    rows.add("가로 홈: 창살 칸이 뽑기 오차 0.3 mm 를 넣어도 8 mm 아래라 손가락(지름 10)이 못 듦. 상자는 홈 끝에 닿지 않고 위아래 틈은 0.3 mm",
             open_max < 8.0 and SW - BW - R >= 1.0 and SH - BH <= 0.31,
             f"창살 {NBAR}개(너비 {BAR_W:g}, 두께 {BAR_T:g}), 칸 {OPEN:.1f} mm(가장 클 때 {open_max:.1f}), 끝까지 갔을 때 홈 끝 틈 {SW - BW - R:.1f} mm")
    mu = 0.3
    ratio = 2 * mu * R / (PY_HI - PY_LO)
    rows.add("잠기지 않음: 핀이 가운데에서 옆으로 벗어나 생기는 비트는 힘 때문의 안내 마찰이 미는 힘보다 훨씬 작음(마찰 0.3)", ratio < 0.3,
             f"안내 마찰은 위아래로 미는 힘의 {ratio:.2f}배(꼬치 위아래 사이 {PY_HI - PY_LO:g} mm)")
    ends = min(PY_LO - (C[1] + R) - SLOT_Y0, SLOT_Y1 - (PY_HI - (C[1] - R)))
    edge = min(END_Y1 - (PY_HI - YC_LO), (PY_LO - YC_HI) - END_Y0)
    rows.add("곧은 안내: 끝마다 꼬치 둘이 긴 홈에 늘 들어 있고 홈 끝에 닿지 않음, 홈 폭은 가는 손가락이 못 드는 폭, 마개는 늘 끝 판 앞에 겹쳐 가장자리가 마개를 안 넘음",
             ends >= 0.5 and K.TURN_D < 9.4 and edge >= CAP_R,
             f"홈 길이 {SLOT_Y1 - SLOT_Y0 + K.TURN_D:.1f}, 폭 {K.TURN_D:.2f} mm, 끝 여유 {ends:.1f} mm, 꼬치에서 끝 판 위아래 끝까지 가장 가까울 때 {edge:.1f} mm(마개 반지름 {CAP_R:g})")
    top_line = C[1] + HOLE_R + 3.5
    rows.add("눈금: 눈금 7개가 바퀴 각 빼기 90부터 90까지 30도마다 가리킴 높이에 오고, 위쪽 표는 바퀴 밖의 판에 있음",
             all(abs(head_pos(a)[1] + y - C[1]) < 1e-9 for a, y in zip(TICK_DEG, TICK_Y)) and top_line > C[1] + RD and top_line + 6.0 <= PAN_Y1,
             "눈금 자리(십자머리 가운데에서) " + ", ".join(f"{y:.1f}" for y in TICK_Y) + " mm, 높이 = 18 곱하기 sin(각)")
    W, h, F = fall()
    low = min(YC_LO - ROD_L, YC_LO + END_Y0) - K.BASE_TOP
    rows.add("손을 놓아 십자머리가 제 무게로 떨어질 때: 아래 끝과 바닥판 사이에 16 mm 손가락 자리가 남고, 다른 데에 눌려도 힘이 작음(16 에서 12 mm 로 눌린다고 봄)",
             low >= 16.0 - 1e-9 and F < X.PINCH_LIM,
             f"움직이는 무게 {W:.2f} 뉴턴, 떨어지는 높이 {h:g} mm, 치는 힘 {F:.1f} 뉴턴, 아래 끝과 바닥판 틈 {low:.1f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(바퀴 돌리기와 십자머리 밀기): 뒤판, 바닥판, 기둥 판, 바퀴, 십자머리와 막대와 창살, 상자, 마개, 고리. 기둥 판의 바퀴 구멍은 앞면 높이가 같은 바퀴가 틈 0.8 mm 로 메워 판 윤곽을 구멍 없이 봄")
    rows.stress(stress_rows(), note=f"막대 아래 끝을 앞으로 50 뉴턴 당기면 마개 하나에 가장 큰 {cap_pull():.1f} 뉴턴이 걸림(꼭 끼움이 이보다 약하면 마개가 빠짐, 부러지지는 않음). 뒤로 밀면 0.6 mm 뒤의 판이 받음. 꼬치 응력은 끝 판 두께 가운데에서 닿는다고 봄(앞면에서 닿는다고 나쁘게 보면 {X.skewer(F_SIDE, END_Z[1] - PAN_Z, K.SKEWER_D, '외팔'):.1f})")
    rows.pegs(anchors(), len(panel_holes()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 바퀴와 뒤판 0.6, 바퀴와 십자머리 0.6, 판과 십자머리 0.6, 축 꼬치 끝과 십자머리 0.6, 상자와 창살 0.6, 핀 끝과 창살 0.9, 마개와 끝 판 0.6, 바퀴와 판 구멍 0.8",
             DZ[0] >= 0.59 and TZ[0] - DZ[1] >= 0.59 and TZ[0] - PAN_Z >= 0.59 and TZ[0] - AX_END >= 0.59 and BAR_Z[0] - BZ[1] >= 0.59 and BAR_Z[0] - PIN_END >= 0.89
             and CAP_Z[0] - END_Z[1] >= 0.59 and HOLE_R - RD >= 0.7,
             f"뒤판 {DZ[0]:.1f}, 바퀴 {TZ[0] - DZ[1]:.1f}, 상자와 창살 {BAR_Z[0] - BZ[1]:.1f}, 핀 끝과 창살 {BAR_Z[0] - PIN_END:.1f}, 마개 {CAP_Z[0] - END_Z[1]:.1f}, 바퀴와 판 구멍 {HOLE_R - RD:.1f} mm")
    edge_gap = min(PAN_Y1 - (YC_HI + END_Y1), K.BOARD_Y[1] - (YC_HI + END_Y1), min(YC_LO + END_Y0, YC_LO - ROD_L) - K.BASE_TOP)
    rows.add("움직이는 끝은 판과 뒤판의 위 끝, 바닥판에서 늘 16 mm 이상 안쪽(가장자리를 넘나들며 끼는 자리가 없음)", edge_gap >= 16.0 - 1e-9, f"가장 가까울 때 {edge_gap:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PEG),
             *((f"안내 꼬치 {h}", S0[f"안내 꼬치 {h}"], z, 40.0) for h in GH), ("바퀴 축 꼬치", S0["바퀴 축 꼬치"], z, 40.0),
             ("돌림 바퀴", m["돌림 바퀴"], z, 40.0), ("크랭크 핀", m["크랭크 핀"], z, 40.0), ("축 고리", S0["축 고리"], z, 20.0),
             ("상자", m["상자"], z, 20.0), ("십자머리", m["십자머리"], z, 30.0), ("창살", m["창살"], z, 30.0), *((f"안내 마개 {h}", S0[f"안내 마개 {h}"], z, 20.0) for h in GH)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = [float(p["make"]().volume()) / 1000 for p in PARTS]
    rows.add("출력물 하나의 부피 300 세제곱 센티미터 아래", max(vols) < 300, ", ".join(f"{p['file']} {v_:.0f}" for p, v_ in zip(PARTS, vols)))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and CAP_Z[0] + 5.0 <= G_END <= CAP_Z[0] + CAP_HOLE
              and CB_Z + 2.0 <= AX_END and PEG_END <= PAN_Z and PIN_END - BZ[0] >= 5.0 and RINGS == {2: 1})
    rows.add("꼬치 길이 5 mm 단위와 10 이상, 마개에 5 mm 넘게 물리고 끝이 마개 속, 판 꼬치는 앞으로 안 튀어나옴, 핀이 상자에 5 mm 넘게 듦", ok_len,
             f"{CUT_TXT}. 안내 꼬치 끝 {G_END:g}(마개 속 {G_END - CAP_Z[0]:.1f}), 핀 끝 {PIN_END:g}(상자 속 {PIN_END - BZ[0]:.1f}), 축 끝 {AX_END:g}")
    used = {}
    for t_ in T:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_.split("로 잘라요")[-1]):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    cut = {int(x_): int(y_) for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", T[0].split("로 잘라요")[0])}
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and cut == want == used and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 자르는 꼬치 길이와 개수, 꽂는 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {cut} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(panel=("#e2e8f0", "#64748b"), grill=("#bfdbfe", "#1d4ed8"), disc=("#94a3b8", "#334155"), head=("#93c5fd", "#1d4ed8"), box=("#fcd34d", "#b45309"), cap=("#a8a29e", "#44403c"))


def front(th):
    d = dict(panel=panel_plan().difference(unary_union([K.fit_hole(*c) for c in panel_holes()])), cyl=cyl_lines(), ptr=unary_union(pointer_lines()),
             disc=move(circ(RD, n=192).difference(circ(CB_R)), *C), lines=move(unary_union([disc_lines(), crank_groove()]), *C, deg=th), spk=move(spokes(), *C, deg=th),
             dimp=unary_union([move(circ(3.5, c, 32), *C, deg=th) for c in dimples()]),
             head=move(head_front(), *head_pos(th)),
             box=move(box_outline().difference(circ(K.TURN_D / 2)), *pin_pos(th)))
    d["grill"] = move(grill_plan(), *head_pos(th))
    d["pin"] = circ(K.SKEWER_D / 2, pin_pos(th))
    d["caps"] = unary_union([circ(CAP_R, K.hole(h)) for h in GH])
    d["pegs"] = unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG])
    d["axle"] = circ(K.SKEWER_D / 2, C)
    return d


def draw_mech(f, g):
    f.path(g["panel"], *COL["panel"], 1.0)
    f.path(g["disc"], *COL["disc"], 1.0)
    f.path(g["spk"], "#7c8da3", "#64748b", 0.5)
    f.path(g["lines"], "#1e293b", "#1e293b", 0.5)
    f.path(g["dimp"], "#cbd5e1", "#475569", 0.7)
    f.path(g["cyl"], "#334155", "#334155", 0.5)
    f.path(g["ptr"], "#b91c1c", "#b91c1c", 0.5)
    f.path(g["pegs"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["axle"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["box"], *COL["box"], 1.1)
    f.path(g["pin"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["head"], *COL["head"], 1.1, 0.95)
    f.path(g["grill"], *COL["grill"], 1.0, 0.9)
    f.path(g["caps"], *COL["cap"], 1.0)


def draw_assembly():
    f = K.Fig(1600, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "가는 선은 바퀴가 270도일 때예요. 바퀴를 돌리면 상자 B는 홈을 좌우로 오가고 십자머리 A와 막대 C는 위아래로만 움직여요.", "s", "start", px=True)
    f.at(800, 940, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, q = front(ASM), front(270.0)
    draw_mech(f, g)
    for k in ("head", "box"):
        f.path(q[k], "none", "#334155", 0.8)
    f.arc_arrow(C[0], C[1], 46.0, 118, 150)
    bx, by = pin_pos(ASM)
    hy = head_pos(ASM)[1]
    f.label(0.0, C[1] + HOLE_R + 5, 128, 174, "바퀴 줄을 읽는 표", "start", "s")
    f.label(PIN_X + 3, PY_HI + 2, 128, 152, "기둥 안내 D(꼬치와 마개)", "start", "s")
    f.label(END_X1 - 2, C[1], 128, 118, "눈금과 가리킴", "start", "s")
    f.label(bx + 6, by + 3, 128, 96, "미끄럼 상자 B(창살 뒤)", "start", "s")
    f.label(bx, by - 1, 128, 76, "크랭크 핀", "start", "s")
    f.label(PAN_X - 4, 44.0, 128, 44, "기둥 D(판)", "start", "s")
    f.label(FW - 2, hy - FH + 3, 128, 22, "십자머리 A", "start", "s")
    f.label(-22.0, C[1] + 34, -128, 160, "플라이휠(돌림 바퀴)", "end", "s")
    f.label(-PIN_X - 3, PY_HI, -128, 136, "기둥 안내 D", "end", "s")
    f.label(-END_X1 + 3, hy - 20, -128, 92, "긴 홈이 난 끝 판", "end", "s")
    f.label(-5.0, hy - ROD_L + 8, -128, 30, "피스톤 막대 C", "end", "s")
    f.label(-14.0, 20.0, -128, 10, "새긴 실린더", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(panel=(420, 420, 3.8), crosshead=(1150, 420, 5.0), wheel=(330, 1100, 4.2), grill=(820, 1030, 4.6), box=(770, 1270, 9.0), cap=(1250, 1100, 10.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 46, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1430, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    pan = unary_union([g["panel"]]).difference(g["cyl"])
    disc = g["disc"].difference(g["lines"])
    pin = circ(K.SKEWER_D / 2, pin_pos(ASM))
    ring = circ(K.RING_OD / 2, C)
    steps = [
        dict(cap=Tx[0], new=[pan], sk=H_PEG),
        dict(cap=Tx[1], old=[pan], sk_old=H_PEG, sk=GH),
        dict(cap=Tx[2], old=[pan], sk_old=[*H_PEG, *GH], new=[disc, pin, ring], sk=[H_C]),
        dict(cap=Tx[3], old=[pan, disc], sk_old=GH, new=[g["box"]]),
        dict(cap=Tx[4], old=[pan, disc, g["box"]], new=[g["head"], g["grill"], g["caps"]]),
        dict(cap=Tx[5], old=[pan, disc, g["box"], g["head"], g["grill"], g["caps"]], spin=[(C[0], C[1], 48.0, 115, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=560,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[1], add=[sk_(SK_G, h, S_[f"안내 꼬치 {h}"]) for h in GH]),
        dict(text=T[2], add=[sk_(SK_AX, H_C, S_["바퀴 축 꼬치"]), pr("wheel", m["돌림 바퀴"]), sk_(SK_PIN, "돌림 바퀴", m["크랭크 핀"]), dict(kind="ring", t=2, solid=S_["축 고리"])]),
        dict(text=T[3], add=[pr("box", m["상자"])]),
        dict(text=T[4], add=[pr("crosshead", m["십자머리"]), pr("grill", m["창살"]), *(pr("cap", S_[f"안내 마개 {h}"]) for h in GH)]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
