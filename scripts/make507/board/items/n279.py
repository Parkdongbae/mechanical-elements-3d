# 279 홈 십자머리 크랭크(스카치 요크) — 출력만으로 만들기
# 돌림 바퀴를 돌리면 바퀴의 핀에 끼운 상자가 십자머리의 세로 홈을 오르내리고, 십자머리와 두 막대는 좌우로 곧게 오가요.
# 원본: src/mm507/models/m279.ts, 설계표 docs/mm507-sheets/279.md. 원본과 다른 것은 GUIDE["simplify"].
# 막대 안내: 고정 벽 없이, 막대 두 끝마다 긴 홈 셋을 고정 꼬치 셋에 걸어 곧게 미끄러지게 함(276 의 꼴을 셋으로).
# 세로 홈 앞에는 십자머리와 한 몸인 가로 창살 다섯: 칸이 6.8 mm 라 손가락(지름 10)이 홈에 못 들고, 칸 사이로 상자가 보임.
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

NO = 279
NAME = "홈 십자머리 크랭크"
MODEL = "m279"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C, H_I = "K7", "O11"                                     # 바퀴 축, 바퀴 눈금을 읽는 가리킴 꼬치
H_G = {-1: ["E6", "E8"], 1: ["Q6", "Q8"]}                 # 막대를 거는 안내 꼬치(마개를 씀)
H_M = {-1: "E7", 1: "Q7"}                                 # 막대를 거는 가운데 안내 꼬치
C = K.hole(H_C)                                           # (0, 80)
PI_ = K.hole(H_I)                                         # (40, 120)
PHI0 = math.degrees(math.atan2(PI_[1] - C[1], PI_[0] - C[0]))
R = 18.0                                                  # 크랭크 반지름
RD = 50.0                                                 # 돌림 바퀴 반지름
BW, BH = 7.0, 11.0                                        # 상자 반너비, 반높이
SW = BW + 0.3                                             # 홈 반너비
SH = BH + R + 1.5                                         # 홈 반높이
FW, FH = SW + 8.0, SH + 7.0                               # 틀 반너비, 반높이
NBAR, BAR_W, BAR_T = 5, 4.0, 3.0                          # 창살: 개수, 너비, 두께
OPEN = (2 * SH - NBAR * BAR_W) / (NBAR + 1)               # 창살 칸
RH = 18.0                                                 # 막대 반높이
PIN_X = 60.0
GUIDE_Y = (-10.0, 0.0, 10.0)                              # 안내 꼬치 셋의 높이(막대 가운데에서)
GUIDE_A = R + 0.6                                         # 긴 홈 두 끝 둥근 자리 가운데까지
END_X = 86.8                                              # 막대 끝(가운데에서)
TICK_DEG = (0, 30, 60, 90, 120, 150, 180)
TICK_X = [PIN_X - R * math.cos(a * DEG) for a in TICK_DEG]  # 오른 막대의 눈금 자리(십자머리 좌표)
DIMPLE_R, LINE_R = 43.0, (39.0, 46.4)
PG = {s: K.hole(h) for s, h in H_M.items()}               # (∓60, 80)

# ═════════════════ 앞뒤 ═════════════════
DZ = (0.6, 9.0)                                           # 돌림 바퀴
CB_R, CB_Z = 5.8, 6.8                                     # 바퀴 앞의 고리 자리
TZ = (9.6, 19.6)                                          # 십자머리
BZ = (9.6, 16.0)                                          # 상자(앞은 창살)
BAR_Z = (TZ[1] - BAR_T, TZ[1])
CAP_Z = (TZ[1] + 0.6, TZ[1] + 11.6)                       # 마개
CAP_R, CAP_HOLE = 6.0, 9.0
SK_AX, SK_G, SK_M, SK_PIN, SK_I = 15, 35, 25, 15, 10
AX_END = -K.BOARD_T + SK_AX                               # 9
G_END = -K.BOARD_T + SK_G                                 # 29
M_END = -K.BOARD_T + SK_M                                 # 19
PIN_END = DZ[0] + SK_PIN                                  # 15.6
I_END = -K.BOARD_T + SK_I                                 # 4


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def move(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)) if deg else g, x, y)


def pin_pos(th):
    return (C[0] + R * math.cos(th * DEG), C[1] + R * math.sin(th * DEG))


def head_pos(th):
    return (C[0] + R * math.cos(th * DEG), C[1])


ASM = 30.0
POSES = [float(v) for v in range(0, 360, 10)] + [45.0, 135.0, 225.0, 315.0]


# ═════════════════ 평면 윤곽 ═════════════════
def frame_outline():
    return box(-FW + 5, -FH + 5, FW - 5, FH - 5).buffer(5.0, 16)


def slot_plan():
    return box(-SW, -SH, SW, SH)


def bars_plan():
    """홈 앞을 가로지르는 창살(홈 벽에 0.5 mm 씩 물림)"""
    y = [-SH + OPEN + k * (BAR_W + OPEN) for k in range(NBAR)]
    return unary_union([box(-SW - 0.5, v, SW + 0.5, v + BAR_W) for v in y])


def guide_slots():
    return unary_union([LineString([(s * PIN_X - GUIDE_A, y), (s * PIN_X + GUIDE_A, y)]).buffer(K.TURN_D / 2, 32) for s in (-1, 1) for y in GUIDE_Y])


def ticks():
    """오른 막대 윗가장자리의 세모 홈"""
    return unary_union([Polygon([(x - w, RH + 0.5), (x + w, RH + 0.5), (x, RH - 2.5)]) for a, x in zip(TICK_DEG, TICK_X) for w in [1.5 if a == 90 else 0.9]])


@lru_cache(None)
def head_outline():
    """십자머리의 바깥 윤곽(틀 + 좌우 막대)"""
    return unary_union([frame_outline(), box(-END_X + 4, -RH + 4, END_X - 4, RH - 4).buffer(4.0, 16)])


def head_plan():
    """창살 뒤층의 윤곽(세로 홈이 뚫림)"""
    return head_outline().difference(unary_union([slot_plan(), guide_slots(), ticks()]))


def head_front():
    """앞에서 본 십자머리(창살까지). 손가락이 만나는 윤곽"""
    return unary_union([head_plan(), bars_plan()])


def box_outline():
    return box(-BW + 1.5, -BH + 1.5, BW - 1.5, BH - 1.5).buffer(1.5, 16)


def taper_lines():
    """안감과 쐐기의 갈림선을 본뜬 비스듬한 새김(아래가 좁음)"""
    g = unary_union([LineString([(s * (3.2 - 0.1 * (BH + 1)), -BH - 1), (s * (3.2 + 0.1 * (BH + 1)), BH + 1)]).buffer(0.4, 8) for s in (-1, 1)])
    return g.difference(box(-BW - 1, -5.0, BW + 1, 5.0))


def disc_lines():
    out = []
    for j in range(12):
        a = (PHI0 + 30 * j) * DEG
        w = 3.0 if j == 0 else 1.2
        out.append(LineString([(LINE_R[0] * math.cos(a), LINE_R[0] * math.sin(a)), (LINE_R[1] * math.cos(a), LINE_R[1] * math.sin(a))]).buffer(w / 2, 8))
    return unary_union(out)


def dimples():
    return [(DIMPLE_R * math.cos((PHI0 + 15 + 30 * j) * DEG), DIMPLE_R * math.sin((PHI0 + 15 + 30 * j) * DEG)) for j in range(12)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def disc_local():
    m = cyl(RD, *DZ, n=240)
    m -= cyl(K.TURN_D / 2, DZ[0] - 1, DZ[1] + 1, n=64)
    m -= cyl(CB_R, CB_Z, DZ[1] + 1, n=64)
    m -= cyl(K.FIT_D / 2, DZ[0] - 1, DZ[1] + 1, (R, 0.0), 64)
    for c in dimples():
        m -= cyl(3.5, DZ[1] - 1.2, DZ[1] + 1, c, 48)
    return m - K.prism(disc_lines(), DZ[1] - 0.8, DZ[1] + 1)


@lru_cache(None)
def head_local():
    return K.prism(head_plan(), *TZ) + K.prism(bars_plan(), *BAR_Z)


@lru_cache(None)
def box_local():
    m = K.prism(box_outline(), *BZ) - cyl(K.TURN_D / 2, BZ[0] - 1, BZ[1] + 1, n=64)
    return m - K.prism(taper_lines(), BZ[1] - 0.6, BZ[1] + 1)


@lru_cache(None)
def cap_solid():
    """안내 마개: 옆면에 세로 홈(눈금을 읽는 표)"""
    L = CAP_Z[1] - CAP_Z[0]
    return cyl(CAP_R, 0.0, L) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE, n=64) - K.prism(box(-0.6, CAP_R - 1.2, 0.6, CAP_R + 1), -1.0, L + 1)


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


def disc_at(th):
    return disc_local().rotate((0, 0, th)).translate((C[0], C[1], 0))


def head_at(th):
    x, y = head_pos(th)
    return head_local().translate((x, y, 0))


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


SIDE = {-1: "왼", 1: "오른"}


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "바퀴 축 꼬치": sk(C, -K.BOARD_T, AX_END),
         "축 고리": ring_solid(C, CB_Z, CB_Z + 2.0), "가리킴 꼬치": sk(PI_, -K.BOARD_T, I_END)}
    for s, n in SIDE.items():
        d[f"{n} 가운데 꼬치"] = sk(PG[s], -K.BOARD_T, M_END)
        for h in H_G[s]:
            d[f"안내 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, G_END)
            d[f"안내 마개 {h}"] = cap_solid().translate((*K.hole(h), CAP_Z[0]))
    return d


def movers(th):
    return {"돌림 바퀴": disc_at(th), "크랭크 핀": pin_at(th), "상자": box_at(th), "십자머리": head_at(th)}


# ═════════════════ 끼임 ═════════════════
SAME = "십자머리와 상자 자리는 바퀴에 꼭 끼운 핀 자리로만 정해져 윤곽 오차에 안 바뀜(놀음은 따로 줌)"


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 96))                                           # noqa: E731
    both = lambda f: unary_union([f(s) for s in (-1, 1)])                          # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "축 고리": ("fix", d(C, K.RING_OD / 2), CB_Z + 2.0),
            "가리킴 꼬치": ("fix", d(PI_, K.SKEWER_D / 2), I_END),
            "가운데 꼬치 둘": ("fix", both(lambda s: d(PG[s], K.SKEWER_D / 2)), M_END),
            "안내 마개 넷": ("fix", unary_union([d(K.hole(h), CAP_R) for s in (-1, 1) for h in H_G[s]]), CAP_Z[1]),
            "돌림 바퀴": ("disc", fat(circ(RD, n=360)), DZ[1]),
            "십자머리": ("head", fat(head_front()), TZ[1]),
            "상자": ("box", fat(box_outline()), BZ[1])}


def fn_path(th, e):
    return {"disc": (th, C), "head": (0.0, head_pos(th)), "box": (0.0, pin_pos(th))}


def paths():
    return [X.Path("돌림 바퀴를 돌리기", fn_path, 0.0, 360.0, "loop", same=SAME),
            X.Path("막대를 손으로 밀고 당기기(바퀴가 따라 돎)", fn_path, 0.0, 360.0, "loop", hand=[("head", (0.0, 0.0))], same=SAME)]


def pinch_plays():
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]       # noqa: E731
    p = (K.TURN_D - K.SKEWER_D) / 2
    return {"disc": ends(p, p), "head": ends(SW - BW + p, p), "box": ends(p, p)}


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
    dict(file="279-disc.stl", label="돌림 바퀴(눈금 줄과 손끝 홈)", count=1, make=lambda: flat_make(disc_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 쪽이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="279-head.stl", label="십자머리(창살 달린 틀과 좌우 막대)", count=1, make=lambda: flat_make(head_local().rotate((180, 0, 0))),
         pose="창살이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트"),
    dict(file="279-box.stl", label="미끄럼 상자", count=1, make=lambda: flat_make(box_local()),
         pose="비스듬한 새김이 위로 가게 눕혀 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움, 눈에 띄는 색"),
    dict(file="279-cap.stl", label="안내 마개(옆에 홈)", count=4, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_G, count=4, use="십자머리가 걸려 미끄러지는 안내 꼬치(위아래, 마개를 씀)", at=[*H_G[-1], *H_G[1]]),
    dict(len=SK_M, count=2, use="가운데 안내 꼬치", at=list(H_M.values())),
    dict(len=SK_AX, count=2, use="바퀴 축, 크랭크 핀", at=[H_C, "돌림 바퀴"]),
    dict(len=SK_I, count=1, use="바퀴 눈금을 읽는 가리킴", at=[H_I]),
]
RINGS = {2: 1}
BUY = []
CUT_TXT = f"{SK_G} mm 꼬치 4개, {SK_M} mm 꼬치 2개, {SK_AX} mm 꼬치 2개, {SK_I} mm 꼬치 1개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="돌림 바퀴의 핀은 둥글게 돌아요. 핀에 끼운 상자는 십자머리의 세로 홈 속에 있어서, 핀이 위아래로 가는 만큼은 상자가 홈을 미끄러지며 흘려보내고, "
              "좌우로 가는 만큼만 홈 벽을 밀어 십자머리를 옮겨요. 그래서 십자머리는 좌우로만 곧게 오가고, 가운데에서 벗어난 거리는 핀이 가운데에서 옆으로 벗어난 거리와 똑같아요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. {SK_AX} mm 꼬치 1개를 {H_C} 구멍(바퀴 축)에, {SK_I} mm 꼬치를 {H_I} 구멍(가리킴)에 뒤판 뒷면까지 꽂아요.",
        f"남은 {SK_AX} mm 꼬치를 돌림 바퀴의 작은 구멍에 뒷면과 꼭 맞게 끼워 핀을 만들어요. 바퀴를 {H_C} 꼬치에 끼우고, 2 mm 고리를 바퀴 앞의 오목한 자리에 눌러 넣어요. 바퀴가 술술 돌아야 해요.",
        f"{SK_G} mm 꼬치 4개를 {', '.join([*H_G[-1], *H_G[1]])} 구멍에, {SK_M} mm 꼬치 2개를 {H_M[-1]}, {H_M[1]} 구멍에 뒤판 뒷면까지 꽂아요. 양쪽에 셋씩 위아래로 나란히 서요.",
        "상자의 구멍을 핀에 끼워요. 비스듬한 새김이 앞을 보고, 세로로 길게 세워요.",
        "십자머리를 앞에서 끼워요. 양 끝의 긴 홈 셋은 꼬치 셋에, 창살 뒤의 세로 홈은 상자에 씌워요. 위아래 꼬치 끝에 안내 마개를 눌러요. 십자머리가 술술 움직일 만큼만 눌러요. 오른쪽 위 마개는 옆의 홈이 위를 보게 해요.",
        "바퀴의 가장 굵은 줄을 가리킴 꼬치에 맞추면 오른쪽 위 마개의 홈에 오른쪽 막대의 가장 안쪽 눈금이 와요. 손끝 홈에 손가락을 대고 바퀴를 줄 하나(30도)씩 돌리며 마개의 홈이 어느 눈금에 오는지 견줘 봐요. 줄 세 개를 돌리면 굵은 눈금(가운데)이 와요.",
    ],
    ask=["바퀴를 줄 하나씩 같은 만큼 돌리는데, 막대가 옮겨 가는 거리는 늘 같을까요? 어디에서 가장 많이 옮겨 가고 어디에서 거의 안 움직일까요?",
         "상자가 없이 둥근 핀만 홈에 넣는다면 홈 벽에 닿는 곳이 어떻게 달라지고, 어느 쪽이 먼저 닳을까요?"],
    simplify=[
        "원래 장치의 상자는 핀을 감싼 안감 둘과 바깥의 쐐기 둘, 조이는 나사 둘로 되어 있어, 닳아서 틈이 생기면 나사로 쐐기를 당겨 틈을 없애요. 여기서는 나사를 만들 수 없어 상자를 한 덩이로 했고, 쐐기와 안감의 갈림선은 새김으로만 보여요. 틈을 조이는 일은 할 수 없어요.",
        "손가락이 홈에 끼지 않도록 세로 홈 앞에 가로 창살 다섯을 두었어요. 원래 그림에는 창살이 없고, 상자 위의 나사와 판이 보여요.",
        "원래 그림의 굽은 크랭크 팔 대신 둥근 바퀴를 손으로 돌려요.",
        "원래 그림에는 막대를 받치는 것이 보이지 않아요. 여기서는 넓게 만든 막대의 긴 홈을 고정 꼬치에 걸었어요.",
        "눈금, 가리킴 꼬치, 마개의 홈은 움직인 거리를 견주려고 더한 것이에요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 십자머리를 앞으로 세게 당기면 마개가 빠질 수 있어요(부러지지는 않아요). 빠지면 다시 끼워요. "
         "끝에서 막대만 밀면 바퀴가 돌지 않아요. 그때는 바퀴를 돌려요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def stress_rows():
    H = X.HOLD
    zm = sum(TZ) / 2
    T = TZ[1] - TZ[0]
    zin = lambda h, t: (t * h ** 3 - max(t - 2 * X.SKIN, 0) * max(h - 2 * X.WALL, 0) ** 3) / (6 * h)        # noqa: E731
    zout = lambda w, t: (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)      # noqa: E731
    wall = FW - SW
    F_END = H * (END_X + PIN_X) / (2 * PIN_X)
    # 긴 홈 셋이 나눈 살 넷(위아래 두 살, 가운데 두 살)
    h_in, h_out = GUIDE_Y[2] - K.TURN_D, RH - GUIDE_Y[2] - K.TURN_D / 2
    L = PIN_X + GUIDE_A + K.TURN_D / 2 - PIN_X
    v_in = H * h_in ** 3 / (2 * h_in ** 3 + 2 * h_out ** 3)
    bar_L = 2 * SW
    return [("크랭크 핀(바퀴를 붙잡고 막대를 50 뉴턴으로 밂: 바퀴 앞면에서 상자 가운데까지)", X.skewer(H, sum(BZ) / 2 - DZ[1], K.SKEWER_D, "외팔"), X.LIM_SK),
            ("바퀴 축 꼬치(바퀴를 옆으로 50 뉴턴)", X.skewer(H, sum(DZ) / 2, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("안내 꼬치(막대 한 끝을 아래로 50 뉴턴: 지렛대로 커진 힘을 꼬치 셋이 나눔, 뒤판에서 막대 가운데까지)", X.skewer(F_END / 3, zm, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("가리킴 꼬치(앞 끝을 50 뉴턴)", X.skewer(H, I_END, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("막대 끝(꼬치 바깥 끝을 앞으로 50 뉴턴, 홈 옆의 네 살)", H * (END_X - PIN_X) / (2 * zout(h_out, T) + 2 * zout(h_in, T)), X.LIM_P),
            ("막대 끝(같은 자리를 아래로 50 뉴턴, 홈 옆 살 하나의 굽힘)", v_in * L / 2 / zin(h_in, T), X.LIM_P),
            ("틀 옆 살(틀 위 끝을 앞으로 50 뉴턴, 두 살)", H * FH / (2 * zout(wall, T)), X.LIM_P),
            ("틀 옆 살(옆 가운데를 안쪽으로 50 뉴턴, 위아래 끝에서만 받친다고 봄)", H * (2 * (SH + 3.5)) / 4 / zin(wall, T), X.LIM_P),
            ("창살 하나(손끝으로 50 뉴턴, 폭에 고르게, 두 끝이 물림)", H * bar_L / 12 / (BAR_W * BAR_T ** 2 / 6), X.LIM_P),
            ("상자 구멍 벽 눌림(50 뉴턴)", H / (K.SKEWER_D * (PIN_END - BZ[0])), X.LIM_P)]


# ═════════════════ 검사 ═════════════════
def seen():
    def box_(th):
        x, y = pin_pos(th)
        return [np.array((x + dx, y + dy, BZ[1] + 0.05)) for dx in (-5.5, 0.0, 5.5) for dy in np.linspace(-9.5, 9.5, 11) if abs(dy) > 3.5 or dx]

    def head_(th):
        x, y = head_pos(th)
        return [np.array((x + v, y + dy, TZ[1] + 0.05)) for v in (-40.0, -25.0, 25.0, 35.0) for dy in (-5.0, 13.5)] \
            + [np.array((x + v, y + dy, TZ[1] + 0.05)) for v in (-11.0, 11.0) for dy in (-34.0, -24.0, 24.0, 34.0)]

    def disc_(th):
        pts = []
        for j in range(12):
            a = (PHI0 + th + 30 * j) * DEG
            for r in (40.0, 43.0, 46.0):
                pts.append(np.array((C[0] + r * math.cos(a), C[1] + r * math.sin(a), DZ[1] - 0.75)))
        return pts

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n != "뒤판"]
    eye = X.model_eye((0.15, 1.75, 5.4), (0.0, 1.6, 0.0), (0.0, 80.0, TZ[1]), 50.0)
    return X.seen({"상자": box_, "십자머리": head_, "바퀴 눈금 줄": disc_}, solids, [float(v) for v in range(0, 360, 30)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_C, H_I, *H_M.values(), *H_G[-1], *H_G[1]]
    ext = []
    for th in POSES:
        ext.append(move(head_outline(), *head_pos(th)).bounds)
        ext.append(circ(RD, C).bounds)
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 것은 바닥판 윗면에서 15 mm 넘게 위이고 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and e[1] - K.BASE_TOP >= 15.0 and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[3] <= K.BOARD_Y[1],
             f"바퀴 축 {H_C}, 안내 꼬치 {', '.join(holes[2:])}, 가리킴 {H_I}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm")
    table = []
    for th in (0, 30, 60, 90, 120, 150, 180, 270):
        table.append(f"{th}도 막대 {head_pos(th)[0]:.1f}, 상자 높이 {pin_pos(th)[1] - C[1]:.1f}")
    inside = max(float(move(box_outline(), *pin_pos(th)).difference(move(slot_plan(), *head_pos(th))).area) for th in POSES)
    rows.add("요점: 상자 가운데는 핀, 상자는 홈 안에 있고, 십자머리는 좌우로만 18 곱하기 cos(크랭크 각) 만큼 옮겨 감(왕복 폭 36 mm)",
             inside < 1e-6 and all(abs(head_pos(th)[1] - C[1]) < 1e-9 for th in POSES),
             f"홈 밖으로 나간 상자 {inside:.3f} 제곱 mm. " + "; ".join(table))
    open_max = OPEN + 0.6
    rows.add("세로 홈: 창살 칸이 뽑기 오차 0.3 mm 를 넣어도 8 mm 아래라 손가락(지름 10)이 못 듦. 상자는 홈 끝에 닿지 않고 옆 틈은 0.3 mm",
             open_max < 8.0 and SH - BH - R >= 1.0 and SW - BW <= 0.31,
             f"창살 {NBAR}개(너비 {BAR_W:g}, 두께 {BAR_T:g}), 칸 {OPEN:.1f} mm(가장 클 때 {open_max:.1f}), 끝까지 갔을 때 홈 끝 틈 {SH - BH - R:.1f} mm")
    mu = 0.3
    ratio = 2 * mu * R / (2 * PIN_X)
    rows.add("잠기지 않음: 핀이 막대 줄에서 위아래로 벗어나 생기는 비트는 힘 때문의 안내 마찰이 미는 힘보다 훨씬 작음(마찰 0.3)", ratio < 0.2,
             f"안내 마찰은 옆으로 미는 힘의 {ratio:.2f}배")
    glen = 2 * GUIDE_A + K.TURN_D
    cap_gap = min(GUIDE_Y[2] - GUIDE_Y[0] - 2 * CAP_R, 99.0)
    rows.add("곧은 안내: 안내 꼬치가 긴 홈에 늘 들어 있고 홈 끝에 닿지 않음, 홈 폭과 위아래 마개 사이는 가는 손가락이 못 드는 폭, 십자머리 틀과 마개 사이는 17 mm 넘게",
             GUIDE_A - R >= 0.5 and K.TURN_D < 9.4 and cap_gap < 9.4 and PIN_X - CAP_R - R - FW >= 17.0,
             f"홈 길이 {glen:.1f}, 폭 {K.TURN_D:.2f} mm, 끝 여유 {GUIDE_A - R:.1f} mm, 위아래 마개 사이 {cap_gap:.1f} mm. 틀 옆면과 마개 사이 가장 가까울 때 {PIN_X - CAP_R - R - FW:.1f} mm")
    rows.add("눈금: 오른 막대의 눈금 7개가 바퀴 각 0부터 180까지 30도마다 마개 홈 자리에 옴",
             all(abs((head_pos(a)[0] + x) - PG[1][0]) < 1e-9 for a, x in zip(TICK_DEG, TICK_X)) and abs(PHI0 - 45.0) < 0.01,
             "눈금 자리(십자머리 가운데에서) " + ", ".join(f"{x:.1f}" for x in TICK_X) + f" mm. 바퀴의 굵은 줄은 가리킴 방향 {PHI0:.1f}도")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(바퀴 돌리기와 막대 밀기): 뒤판, 바닥판, 바퀴, 십자머리, 상자, 창살, 마개, 꼬치")
    rows.stress(stress_rows(), note=f"틀 위 끝을 앞으로 50 뉴턴 당기면 아래 끝이 바퀴에 닿아 받치고, 안내 마개 넷에 합 100 뉴턴까지(하나에 25) 걸려 꼭 끼움이 풀리면 빠질 수 있음(부러지지 않음). 틀 위 끝을 뒤로 밀면 바퀴가 {TZ[0] - DZ[1]:.1f} mm 뒤에서 받음. 창살 하나의 한가운데를 뾰족한 것으로 50 뉴턴 누르면 {X.HOLD * 2 * SW / 8 / (BAR_W * BAR_T ** 2 / 6):.1f}")
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 바퀴와 뒤판 0.6, 바퀴와 십자머리 0.6, 축 꼬치 끝과 십자머리 0.6, 상자와 창살 0.6, 핀 끝과 창살 1, 마개와 십자머리 0.6",
             DZ[0] >= 0.59 and TZ[0] - DZ[1] >= 0.59 and TZ[0] - AX_END >= 0.59 and BAR_Z[0] - BZ[1] >= 0.59 and BAR_Z[0] - PIN_END >= 0.99 and CAP_Z[0] - TZ[1] >= 0.59,
             f"뒤판 {DZ[0]:.1f}, 바퀴 {TZ[0] - DZ[1]:.1f}, 축 끝 {TZ[0] - AX_END:.1f}, 상자와 창살 {BAR_Z[0] - BZ[1]:.1f}, 핀 끝과 창살 {BAR_Z[0] - PIN_END:.1f}, 마개 {CAP_Z[0] - TZ[1]:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    hs = [*H_G[-1], *H_G[1]]
    order = [("바퀴 축 꼬치", S0["바퀴 축 꼬치"], z, 40.0), ("가리킴 꼬치", S0["가리킴 꼬치"], z, 40.0),
             ("돌림 바퀴", m["돌림 바퀴"], z, 40.0), ("크랭크 핀", m["크랭크 핀"], z, 40.0), ("축 고리", S0["축 고리"], z, 15.0),
             *((f"안내 꼬치 {h}", S0[f"안내 꼬치 {h}"], z, 40.0) for h in hs), *((f"{n_} 가운데 꼬치", S0[f"{n_} 가운데 꼬치"], z, 40.0) for n_ in SIDE.values()),
             ("상자", m["상자"], z, 20.0), ("십자머리", m["십자머리"], z, 30.0), *((f"안내 마개 {h}", S0[f"안내 마개 {h}"], z, 20.0) for h in hs)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and CAP_Z[0] + 5.0 <= G_END <= CAP_Z[0] + CAP_HOLE
              and TZ[1] - 1.0 <= M_END < CAP_Z[0] and CB_Z + 2.0 <= AX_END and PIN_END - BZ[0] >= 5.0 and RINGS == {2: 1})
    rows.add("꼬치 길이 5 mm 단위와 10 이상, 마개에 5 mm 넘게 물리고 끝이 마개 속, 가운데 꼬치는 막대를 거의 다 꿰고 마개에 안 닿음, 핀이 상자에 5 mm 넘게 듦", ok_len,
             f"{CUT_TXT}. 안내 꼬치 끝 {G_END:g}(마개 속 {G_END - CAP_Z[0]:.1f}), 가운데 {M_END:g}, 핀 끝 {PIN_END:g}(상자 속 {PIN_END - BZ[0]:.1f}), 축 끝 {AX_END:g}")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    cut = {int(x_): int(y_) for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", T[0].split("로 잘라요")[0])}
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and cut == want and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 자르는 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {cut} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(disc=("#e2e8f0", "#64748b"), head=("#93c5fd", "#1d4ed8"), box=("#fcd34d", "#b45309"), cap=("#a8a29e", "#44403c"))


def front(th):
    d = dict(disc=move(circ(RD, n=192).difference(circ(CB_R)), *C), lines=move(disc_lines(), *C, deg=th),
             dimp=unary_union([move(circ(3.5, c, 32), *C, deg=th) for c in dimples()]),
             head=move(head_front(), *head_pos(th)),
             box=move(box_outline().difference(circ(K.TURN_D / 2)), *pin_pos(th)), taper=move(taper_lines().intersection(box_outline()), *pin_pos(th)))
    d["pin"] = circ(K.SKEWER_D / 2, pin_pos(th))
    d["caps"] = unary_union([circ(CAP_R, K.hole(h)) for s in (-1, 1) for h in H_G[s]])
    d["mid"] = unary_union([circ(K.SKEWER_D / 2, p) for p in PG.values()])
    top = K.hole(H_G[1][1])
    d["marks"] = box(top[0] - 0.6, top[1] + CAP_R - 1.2, top[0] + 0.6, top[1] + CAP_R)
    d["point"] = circ(K.SKEWER_D / 2, PI_)
    return d


def draw_mech(f, g):
    f.path(g["disc"], *COL["disc"], 1.0)
    f.path(g["lines"], "#475569", "#334155", 0.5)
    f.path(g["dimp"], "#cbd5e1", "#64748b", 0.7)
    f.path(g["box"], *COL["box"], 1.1)
    f.path(g["taper"], "#b45309", "#92400e", 0.5)
    f.path(g["pin"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["head"], *COL["head"], 1.1, 0.95)
    f.path(g["mid"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["caps"], *COL["cap"], 1.0)
    f.path(g["marks"], "#fef08a", "#a16207", 0.4)
    f.path(g["point"], "#c8a165", "#6b4f2a", 0.9)


def draw_assembly():
    f = K.Fig(1500, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 바퀴가 150도일 때예요. 바퀴를 돌리면 상자는 창살 뒤 홈을 오르내리고 십자머리는 좌우로만 오가요.", "s", "start", px=True)
    f.at(750, 940, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, q = front(ASM), front(150.0)
    draw_mech(f, g)
    for k in ("head", "box"):
        f.path(q[k], "none", "#334155", 0.8)
    f.arc_arrow(C[0], C[1], 56.0, 215, 255)
    bx, by = pin_pos(ASM)
    hx = head_pos(ASM)[0]
    top = K.hole(H_G[1][1])
    f.label(PI_[0], PI_[1], 128, 150, f"가리킴 꼬치({H_I})", "start", "s")
    f.label(bx + 4, by + 5, 128, 176, "미끄럼 상자(창살 뒤)", "start", "s")
    f.label(hx + SW, C[1] + 24, 128, 124, "창살 달린 틀(십자머리)", "start", "s")
    f.label(top[0] + 4, top[1] + 2, 128, 100, "안내 꼬치와 마개", "start", "s")
    f.label(hx + TICK_X[5], C[1] + RH - 1, 128, 76, "눈금", "start", "s")
    f.label(PG[1][0] + 2, C[1], 128, 40, "긴 홈 셋", "start", "s")
    f.label(hx - 45, C[1] - 12, -128, 40, "막대", "end", "s")
    f.label(C[0] - 30, C[1] + 35, -128, 140, "돌림 바퀴", "end", "s")
    f.label(C[0] - 25, C[1] - 35, -128, 18, "손끝 홈과 눈금 줄", "end", "s")
    f.label(bx, by, 128, 56, "크랭크 핀", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(disc=(420, 420, 5.0), head=(1150, 420, 4.0), box=(500, 1090, 9.0), cap=(1000, 1090, 10.0))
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
    K.notes(f, 1420, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    disc = g["disc"].difference(g["lines"])
    ax = [H_C, H_I]
    gd = [*H_G[-1], *H_G[1], *H_M.values()]
    pin = circ(K.SKEWER_D / 2, pin_pos(ASM))
    ring = circ(K.RING_OD / 2, C)
    steps = [
        dict(cap=Tx[0], sk=ax),
        dict(cap=Tx[1], new=[disc, pin, ring], sk_old=ax),
        dict(cap=Tx[2], old=[disc, pin, ring], sk_old=ax, sk=gd),
        dict(cap=Tx[3], old=[disc], sk_old=[H_I, *gd], new=[g["box"]]),
        dict(cap=Tx[4], old=[disc, g["box"]], sk_old=[H_I], new=[g["head"], g["caps"]]),
        dict(cap=Tx[5], old=[disc, g["box"], g["head"], g["caps"]], sk_old=[H_I], spin=[(C[0], C[1], 54.0, 215, 265)]),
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
        dict(text=T[0], add=[sk_(SK_AX, H_C, S_["바퀴 축 꼬치"]), sk_(SK_I, H_I, S_["가리킴 꼬치"])]),
        dict(text=T[1], add=[pr("disc", m["돌림 바퀴"]), sk_(SK_AX, "돌림 바퀴", m["크랭크 핀"]), dict(kind="ring", t=2, solid=S_["축 고리"])]),
        dict(text=T[2], add=[*(sk_(SK_G, h, S_[f"안내 꼬치 {h}"]) for h in (*H_G[-1], *H_G[1])), *(sk_(SK_M, H_M[s], S_[f"{n} 가운데 꼬치"]) for s, n in SIDE.items())]),
        dict(text=T[3], add=[pr("box", m["상자"])]),
        dict(text=T[4], add=[pr("head", m["십자머리"]), *(pr("cap", S_[f"안내 마개 {h}"]) for h in (*H_G[-1], *H_G[1]))]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
