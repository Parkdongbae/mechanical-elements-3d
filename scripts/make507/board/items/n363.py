# 363 시소 — 출력만으로 만들기
# 가운데 받침점 굴대에 널판(양 끝 좌석, 손잡이가 한 몸)을 끼워요. 한쪽 끝을 누르면 다른 쪽 끝이 올라가고,
# 양쪽 멈춤 기둥에 닿으면 더 기울지 않아 정해진 각 안에서만 번갈아 흔들려요.
# 받침틀(바닥 가로대, 기둥, 오목 버팀, 둥근 판, 멈춤 기둥 둘, 굴대)은 한 몸이라 멈춤 각이 뽑은 그대로 정해져요.
# 원본(src/mm507/models/m363.ts, docs/mm507-sheets/363.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 널판 각 b 는 반시계가 +(왼쪽 끝이 내려감).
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

NO = 363
NAME = "시소"
MODEL = "m363"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_P = "K8"                                             # 받침점
H_LOW = ["B1", "D1", "H1", "J1", "L1", "N1", "R1", "T1"]           # 바닥 가로대
H_HIGH = ["I10", "J11", "K10", "L11", "M10"]           # 둥근 판 위쪽(널판 뒤)
H_PEG = H_LOW + H_HIGH
P = K.hole(H_P)                                        # (0, 90)
TH = 33.0                                              # 원본의 흔들림 절반각

# 널판(받침점이 원점, 가로 자세)
LEN, HH = 80.0, 7.0                                    # 반 길이, 반 높이
HUB_R = 14.0
BACK_X, BACK_TOP = 72.0, 32.0                          # 등받이 안쪽 면, 위 끝
HAND_X, HAND_Y, HAND_R, STEM = 47.0, 17.0, 4.5, 3.0    # 손잡이 기둥
# 받침틀
BAR_HW, BAR_TOP = 95.0, 25.0                           # 바닥 가로대
COL_HW = 9.0
DISK_R = 37.0
STOP_X0, STOP_X1 = 42.0, 52.0                          # 멈춤 기둥
STOP_GAP = 0.2                                         # 33도에서 널판과 멈춤 기둥 사이
POST_R = 6.0                                           # 받침점 굴대
BORE = 12.4
CBORE_R, CAP_R = 11.6, 11.0

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 8.9                                             # 받침틀 판 앞면(틀 꼬치 끝 9 와 거의 나란함)
Z0 = 9.2                                               # 널판 뒷면(뒤판과의 틈 9.2: 지름 10 손가락이 뒤로 못 듦)
Z1 = Z0 + 14.0                                         # 널판 앞면 23.2
Z_SIDE, Z_CUSH = Z0 + 9.0, Z0 + 11.0                   # 옆판, 방석 앞면(돋을새김)
Z_POST = 21.0                                          # 굴대 앞 끝
Z_CAP0, Z_CAP1 = Z_POST + 0.05, 30.2                   # 마개
SK_AX, SK_PEG = 35, 15
Z_CAP_IN = -K.BOARD_T + SK_AX + 0.2                    # 마개 속 막힌 구멍의 바닥

RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=1.5):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def mirror(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def both(g):
    return unary_union([g, mirror(g)])


def half_ellipse(cx, cy, ax, ay, a0, a1):
    return Polygon([(cx + ax * math.cos(a * DEG), cy + ay * math.sin(a * DEG)) for a in np.linspace(a0, a1, 25)])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def strip_outline():
    """널판, 허브, 등받이, 손잡이(앞뒤 두께 전부)"""
    back = rounded(BACK_X, HH - 2.0, LEN, BACK_TOP, 2.5)
    hand = unary_union([box(HAND_X - STEM, HH - 0.5, HAND_X + STEM, HAND_Y), circ(HAND_R, (HAND_X, HAND_Y))])
    return unary_union([box(-LEN, -HH, LEN, HH), circ(HUB_R), both(back), both(hand)])


@lru_cache(None)
def side_outline():
    """좌석 옆판(반달)"""
    return both(half_ellipse(BACK_X + 0.5, 20.0, 6.5, 11.0, 90, 270))


@lru_cache(None)
def cush_outline():
    """방석(반달)"""
    return both(half_ellipse(65.0, HH - 0.3, 10.0, 6.3, 0, 180))


@lru_cache(None)
def plank_outline():
    return unary_union([strip_outline(), side_outline(), cush_outline()])


def stop_top(x):
    """오른쪽 멈춤 기둥 윗면 높이: -33도 널판 밑면보다 STOP_GAP 아래"""
    c, s = math.cos(TH * DEG), math.sin(TH * DEG)
    return P[1] - HH / c - x * s / c - STOP_GAP


@lru_cache(None)
def stops_outline():
    r = Polygon([(STOP_X0, K.BASE_TOP), (STOP_X1, K.BASE_TOP), (STOP_X1, stop_top(STOP_X1)), (STOP_X0, stop_top(STOP_X0))])
    return both(r)


@lru_cache(None)
def brace_outline():
    """오목 버팀(왼쪽)"""
    pts = [(-COL_HW + 1.0, BAR_TOP - 1.0), (-26.0, BAR_TOP - 1.0)]
    pts += [(-26.0 + 17.0 * math.sin(a * DEG), 70.0 - 46.0 * math.cos(a * DEG)) for a in range(0, 91, 6)]
    pts += [(-COL_HW + 1.0, 70.0)]
    return Polygon(pts)


@lru_cache(None)
def plate_outline():
    return unary_union([rounded(-BAR_HW, K.BASE_TOP, BAR_HW, BAR_TOP, 3.0), box(-COL_HW, K.BASE_TOP, COL_HW, P[1]),
                        both(brace_outline()), circ(DISK_R, P, 192)])


def holes_xy():
    return [P, *(K.hole(h) for h in H_PEG)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL) + K.prism(stops_outline(), 0.0, Z1) + cyl(POST_R, Z_PL - 0.01, Z_POST, P)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def plank_local():
    m = K.prism(strip_outline(), Z0, Z1) + K.prism(side_outline(), Z0, Z_SIDE) + K.prism(cush_outline(), Z0, Z_CUSH)
    return m - cyl(BORE / 2, 0.0, 40.0) - cyl(CBORE_R, Z_POST, 40.0)


@lru_cache(None)
def cap_local():
    """마개(앞이 막힌 고리). 뒷면이 z = 0"""
    return cyl(CAP_R, 0.0, Z_CAP1 - Z_CAP0) - cyl(K.FIT_D / 2, -1.0, Z_CAP_IN - Z_CAP0, n=64)


def movers(b):
    return {"널판": plank_local().rotate((0, 0, b)).translate((P[0], P[1], 0))}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(), "받침점 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_AX), "마개": cap_local().translate((P[0], P[1], Z_CAP0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(-TH, TH, 45)]
ASM = -TH                                              # 조립 그림의 자세(원본 처음 자세: 오른쪽이 내려감)


@lru_cache(None)
def stop_angle(e):
    """윤곽이 e 통통할 때 널판이 멈춤 기둥에 닿는 각(도)"""
    a = plank_outline().buffer(e, 8) if e else plank_outline()
    s = stops_outline().buffer(e, 8) if e else stops_outline()
    hit = lambda b: affinity.translate(affinity.rotate(a, -b, origin=(0, 0)), *P).intersection(s).area > 1e-6       # noqa: E731
    lo, hi = TH - 4.0, TH + 4.0
    if hit(lo) or not hit(hi):
        raise ValueError("멈춤 각이 33도 둘레에 없음")
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if hit(m) else (m, hi)
    return lo


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="363-frame.stl", label="받침틀(기둥, 버팀, 멈춤 기둥, 굴대가 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 굴대와 멈춤 기둥이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 짙은 색"),
    dict(file="363-plank.stl", label="널판(양 끝 좌석, 손잡이가 한 몸)", count=1, make=lambda: flat_make(plank_local()),
         pose="평평한 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="363-cap.stl", label="마개(앞이 막힌 고리)", count=1, make=lambda: flat_make(cap_local().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 구멍이 위로 가게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="받침점 굴대 속을 지나는 축", at=[H_P]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="시소는 가운데 받침점을 축으로 널판이 도는 지레예요. 한쪽 끝을 누르면 그 끝이 내려가는 만큼 반대쪽 끝이 올라가요. "
              "널판은 한 바퀴를 돌지 않고, 내려간 쪽이 멈춤 기둥에 닿는 데까지만 돌아요. 그래서 정해진 각 안에서 번갈아 왔다 갔다 하는 원운동이 돼요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침틀을 뒤판에 대요. 밑은 바닥판에 닿아요. {SK_PEG} mm 꼬치 8개를 아래 가로대의 {', '.join(H_LOW)} 구멍에 끝까지 꽂아요.",
        f"{SK_PEG} mm 꼬치 5개를 둥근 판 위쪽의 {', '.join(H_HIGH)} 구멍에 끝까지 꽂아요. 꼬치 끝이 판 앞면보다 튀어나오면 사포로 갈아요.",
        f"{SK_AX} mm 꼬치 1개를 가운데 굴대 속으로 {H_P} 구멍에 뒤판 뒷면까지 꽂아요. 굴대 앞으로 꼬치가 조금 나와요.",
        "널판을 좌석의 등받이가 위로 가게 들고 가운데 큰 구멍을 굴대에 끼워요. 얕게 파인 쪽이 앞이에요.",
        "마개를 굴대 앞의 꼬치 끝에 눌러 끼워요. 널판에 살짝 닿을 만큼만 밀어요. 헐거우면 꼬치 끝에 종이테이프를 한 겹 감아요.",
        "한쪽 손잡이를 잡고 천천히 눌렀다 놓아요. 반대쪽이 얼마나 올라가는지, 어디에서 멈추는지 살펴봐요.",
    ],
    ask=["오른쪽 끝이 4 cm 내려가면 왼쪽 끝은 몇 cm 올라갈까요? 받침점에서 두 끝까지의 거리를 재어 비교해 봐요.",
         "손가락으로 받침점 가까이를 누를 때와 끝을 누를 때 어느 쪽이 더 쉽게 움직일까요?",
         "멈춤 기둥이 없다면 널판은 어디까지 돌까요?"],
    simplify=[
        "받침점 둘레에 둥근 판을 더했어요. 널판과 가는 기둥 사이에 손가락이 끼지 않게 하려는 거예요.",
        "3D 모델의 검은 고무 멈춤은 받침틀과 한 몸인 기둥의 비스듬한 윗면이에요(책 그림에는 멈춤이 없어요).",
        "3D 모델의 받침점 핀은 꼬치를 품은 굵은 굴대와 앞이 막힌 마개로 바꿨어요.",
        "널판과 기둥은 부러지지 않게 3D 모델보다 두껍게 했고, 좌석과 손잡이는 널판과 한 몸이에요. 좌석은 빨강과 파랑으로 칠해 두면 양 끝을 알아보기 쉬워요.",
        "책 그림의 안쪽 곧은 버팀은 3D 모델처럼 뺐어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "받침틀은 벽 6겹으로 더 튼튼하게 뽑아요. 널판의 뒷면과 큰 구멍의 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "널판을 앞으로 세게 잡아당기면 마개가 빠질 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
def plank_weight():
    """(무게 N, 받침점에서 본 무게중심 높이 mm)"""
    m = plank_local()
    vol, my = 0.0, 0.0
    for z in np.arange(Z0 + 0.25, Z1, 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            vol += g.area
            my += g.area * g.centroid.y
    return mass_g(m) * G9, my / vol


def hand_need(mu, slant):
    """한쪽 끝(받침점에서 80 mm)에 1 N 짐을 달고 반대쪽 끝을 눌러 드는 힘 N(가장 센 각). 무게중심이 받침점보다 높아 생기는 돌림힘도 넣음"""
    W, cy = plank_weight()
    worst = 0.0
    for b in POSES:
        arm = LEN * math.cos(b * DEG)
        F = 1.0
        for _ in range(30):
            F = (1.0 * arm + W * cy * abs(math.sin(b * DEG)) + mu * BORE / 2 * (W + 1.0 + F)) / arm
        worst = max(worst, F / math.cos(slant * DEG))
    return worst


def zin(h, b):
    """눕혀 뽑는 판의 판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def stop_load():
    """올라간 쪽 끝을 한 손으로 누를 때 멈춤 기둥이 받는 힘 N(가장 안쪽 모서리에 닿는다고 봄)"""
    c, s = math.cos(TH * DEG), math.sin(TH * DEG)
    along = (STOP_X0 - HH * s) / c
    return X.HOLD * LEN / along


def stress_rows():
    H = X.HOLD
    R = stop_load()
    T = Z1 - Z0
    return [("널판 판 안 굽힘(끝을 50 뉴턴으로 누를 때, 가운데 통 가장자리)", H * (LEN - HUB_R) / zin(2 * HH, T), X.LIM_P),
            ("널판 앞뒤 굽힘(끝을 앞에서 50 뉴턴으로 밀 때, 둥근 판 가장자리에 걸침)", H * (LEN - DISK_R) / zin(T, 2 * HH), X.LIM_P),
            ("등받이(위 끝을 널판 방향으로 50 뉴턴)", H * (BACK_TOP - HH) / zin(LEN - BACK_X, T), X.LIM_P),
            ("등받이(위 끝을 앞뒤로 50 뉴턴)", H * (BACK_TOP - HH) / zin(T, LEN - BACK_X), X.LIM_P),
            ("손잡이 뿌리(머리를 옆으로 50 뉴턴)", H * (HAND_Y - HH) / zin(2 * STEM, T), X.LIM_P),
            ("손잡이 뿌리(머리를 앞뒤로 50 뉴턴)", H * (HAND_Y - HH) / zin(T, 2 * STEM), X.LIM_P),
            ("받침점 굴대 뿌리(끝을 50 뉴턴으로 누를 때 굴대가 받는 힘은 누르는 힘과 멈춤 힘의 합)", X.post_stress((H + R) * ((Z0 + Z_POST) / 2 - Z_PL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("널판 가운데 구멍 둘레(같은 힘)", X.KT_HOLE * (H + R) / ((2 * HUB_R - BORE) * (Z_POST - Z0)), X.LIM_P),
            ("멈춤 기둥(멈춤 힘이 모두 옆으로 민다고 봄)", R * (stop_top(STOP_X0) - BAR_TOP) / zin(STOP_X1 - STOP_X0, Z1), X.LIM_P),
            ("받침틀 기둥(받침점을 옆으로 50 뉴턴)", H * (P[1] - (P[1] - DISK_R)) / zin(2 * COL_HW, Z_PL), X.LIM_P)]


def pull():
    pegs = holes_xy()
    foot = unary_union([plate_outline(), stops_outline()])
    tips = []
    for b in (-TH, 0.0, TH):
        for x, y in ((LEN, -HH), (LEN, BACK_TOP), (-LEN, -HH), (-LEN, BACK_TOP)):
            q = affinity.rotate(Point(x, y), b, origin=(0, 0))
            tips.append((P[0] + q.x, P[1] + q.y, Z1))
    return X.anchor_pull(foot, pegs, {"널판 끝과 등받이": tips, "마개": [(P[0], P[1], Z_CAP1)], "멈춤 기둥": [(s * STOP_X1, stop_top(STOP_X0), Z1) for s in (-1, 1)]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 틀 꼬치는 끝이 판 앞면에서 0.1 mm 밖에 안 나와 받침틀 판과 한 덩어리로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    base = unary_union([plate_outline(), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])
    return {"널판": ("P", fat(plank_outline()), Z1),
            "받침틀 판": ("fix", fat(base), Z_PL),
            "멈춤 기둥": ("fix", fat(stops_outline()), Z1),
            "받침점 굴대": ("fix", fat(circ(POST_R, P)), Z_POST),
            "마개": ("fix", fat(circ(CAP_R, P)), Z_CAP1),
            "받침점 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, P)), -K.BOARD_T + SK_AX),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def swing_path():
    def fn(t, e):
        return {"P": (t * stop_angle(e), P)}
    return X.Path("한쪽 멈춤에서 다른 쪽 멈춤까지 흔듦", fn, -1.0, 1.0, "swing")


def plays():
    g = (BORE / 2) - POST_R
    return {"P": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t * stop_angle(e)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [swing_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def turn(b, x, y, z):
        q = affinity.rotate(Point(x, y), b, origin=(0, 0))
        return np.array([P[0] + q.x, P[1] + q.y, z])

    def ends_(b):
        return [turn(b, s * u, v, Z1 + 0.05) for s in (-1, 1) for u in range(54, 72, 4) for v in (-4.0, 0.0, 4.0)]

    def seats_(b):
        return [turn(b, s * u, v, Z1 + 0.05) for s in (-1, 1) for u in (74.0, 76.0, 78.0) for v in range(12, 31, 4)]

    def pivot_(b):
        return [np.array([P[0] + r * math.cos(a), P[1] + r * math.sin(a), Z_CAP1 + 0.05]) for r in (3.0, 6.0, 9.0) for a in np.arange(0.0, 6.2, 0.8)]

    def stops_(b):
        return [np.array([s * x, y, Z1 + 0.05]) for s in (-1, 1) for x in (44.0, 47.0, 50.0) for y in (28.0, 34.0, 40.0, 45.0)]

    def solids(b):
        return [m for k, m in {**statics(), **movers(b)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.70, 6.4), (0.0, 1.65, 0.12), (0.0, 82.5, 16.0), 50.0)
    return X.seen({"널판": ends_, "좌석": seats_, "받침점": pivot_, "멈춤 기둥": stops_}, solids, [float(v) for v in np.linspace(-TH, TH, 7)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침틀이 바닥판 위, 구멍 둘레 살 2 mm 이상",
             all(K.name_of(*K.hole(h)) == h for h in (H_P, *H_PEG)) and plate_outline().bounds[1] >= K.BASE_TOP
             and all(plate_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy()),
             f"받침점 {H_P}, 틀 꼬치 {', '.join(H_PEG)}. 받침틀 가로 {2 * BAR_HW:g}, 둥근 판 반지름 {DISK_R:g}")
    ang = {e: stop_angle(e) for e in (0.0, 0.3, -0.3)}
    rows.add("요점: 받침점을 축으로 두 끝이 반대로 오르내리고 멈춤 기둥에 닿아 정해진 각 안에서만 흔들림",
             all(abs(a - TH) <= 2.0 for a in ang.values()),
             f"멈추는 각 그린 대로 {ang[0.0]:.1f}, 둘레로 0.3 클 때 {ang[0.3]:.1f}, 작을 때 {ang[-0.3]:.1f}도(원본 33도). 한 끝 높이가 {2 * LEN * math.sin(ang[0.0] * DEG):.0f} mm 오르내리고 다른 끝은 거꾸로")
    low = P[1] - LEN * math.sin(TH * DEG) - HH * math.cos(TH * DEG)
    top = P[1] + LEN * math.sin(TH * DEG) + BACK_TOP * math.cos(TH * DEG)
    rows.add("내려간 끝이 바닥 가로대에 안 닿고, 올라간 등받이가 뒤판 위 끝 아래", low - BAR_TOP >= 12.0 and top <= K.BOARD_Y[1] - 8.0,
             f"가장 낮은 모서리 높이 {low:.1f}(가로대 윗면 {BAR_TOP:g}), 가장 높은 곳 {top:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    rows.add("널판과 뒤판 사이에 지름 10 손가락이 못 듦, 틀 꼬치 끝이 판 앞면과 거의 나란함", Z0 <= 9.3 and -K.BOARD_T + SK_PEG - Z_PL <= 0.15,
             f"널판 뒷면 {Z0:g}(손가락이 눌려 들 수 있는 지름 9.4), 틀 꼬치 끝 {-K.BOARD_T + SK_PEG:g}, 판 앞면 {Z_PL:g}")
    need = {m: {"바로": hand_need(m, 0.0), "15도 비스듬히": hand_need(m, 15.0)} for m in X.MUS}
    rows.add(*X.hand_row({"널판 끝 누르기": need}))
    W, cy = plank_weight()
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 널판(좌석, 손잡이), 받침틀 판(틀 꼬치 합침), 멈춤 기둥, 굴대, 마개, 받침점 꼬치, 뒤판, 바닥판")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴(널판, 등받이, 손잡이, 받침틀)")
    rows.pegs(pull(), len(holes_xy()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(1.5도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    stop = {"널판 앞": X.first_stop(m["널판"], [S["마개"]], (0, 0, 1)), "널판 뒤": X.first_stop(m["널판"], [S["받침틀"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침틀 판이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + f". 마개는 꼬치에 {-K.BOARD_T + SK_AX - Z_CAP0:.0f} mm 끼워 마찰로 버팀(당기는 힘은 실제 출력으로 확인)")
    z = (0, 0, 1)
    order = [("받침틀", S["받침틀"], z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 30) for h in H_PEG), ("받침점 꼬치", S["받침점 꼬치"], z, 40),
             ("널판", m["널판"], z, 40), ("마개", S["마개"], z, 20)]
    od = X.assembly([S["뒤판"], S["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and Z_CAP0 + 5.0 <= -K.BOARD_T + SK_AX <= Z_CAP_IN and Z_CAP1 - Z_CAP_IN >= 0.8
              and -K.BOARD_T + SK_PEG >= Z_PL)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 마개에 5 mm 넘게 물리고 끝이 마개 속", ok_len,
             f"{CUT_TXT}. 받침점 꼬치 끝 {-K.BOARD_T + SK_AX:g}(마개 {Z_CAP0:.2f}에서 {Z_CAP1:g}, 속 바닥 {Z_CAP_IN:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_P, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#b9916a", "#6b4f2a"), "멈춤": ("#475569", "#1e293b"), "널판": ("#f2cd8a", "#8a5a14"), "마개": ("#cbd5e1", "#475569")}
RED, BLUE = ("#e0705a", "#8f2f1f"), ("#5a92d0", "#1f4a7a")


def front(b):
    """앞에서 본 모양(세계 좌표)"""
    mv = lambda g: affinity.translate(affinity.rotate(g, b, origin=(0, 0)), *P)       # noqa: E731
    seats = unary_union([side_outline(), cush_outline(), box(BACK_X, HH, LEN, BACK_TOP), mirror(box(BACK_X, HH, LEN, BACK_TOP))]).intersection(plank_outline())
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    return {"틀": plate_outline().difference(holes), "멈춤": stops_outline(), "널판": mv(plank_outline().difference(circ(CBORE_R))),
            "빨강": mv(seats.intersection(box(0, -50, 100, 50))), "파랑": mv(seats.intersection(box(-100, -50, 0, 50))),
            "마개": circ(CAP_R, P)}


def draw_assembly():
    f = K.Fig(1660, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "널판 한쪽 끝을 누르면 반대쪽 끝이 올라가고, 내려간 쪽이 멈춤 기둥에 닿으면 멈춰요", "s", "start", px=True)
    s = 4.2
    f.at(600, 800, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(-TH)
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    f.path(g["멈춤"], *COL["멈춤"], 1.0, 1.0)
    f.path(front(TH)["널판"], "none", "#8a5a14", 0.8, 0.5)
    f.path(g["널판"], *COL["널판"], 1.1, 0.95)
    f.path(g["빨강"], *RED, 1.0, 0.95)
    f.path(g["파랑"], *BLUE, 1.0, 0.95)
    f.path(g["마개"], *COL["마개"], 1.0, 1.0)
    for h in H_PEG:
        c = K.hole(h)
        if not g["널판"].buffer(1.0).contains(Point(*c)):
            f.skewer_end(*c, name="")
    for h in H_LOW:
        c = K.hole(h)
        f.text(c[0], c[1] + 5.2, h, "hn", "middle")
    f.text(0, 129.5, f"위쪽 꼬치 {', '.join(H_HIGH)}", "hn", "middle")
    f.label(-55, 133, -125, 155, "왼쪽 좌석", "end")
    f.label(62, 43, 118, 34, "오른쪽 좌석", "start")
    f.label(P[0] + 4, P[1] + 8, 118, 135, f"받침점 마개({H_P})", "start")
    f.label(-30, 108, -125, 130, "널판", "end")
    f.label(-46, 40, -125, 50, "멈춤 기둥", "end")
    f.label(-4, 50, -125, 75, "기둥과 버팀", "end")
    f.label(33, 76, 118, 112, "둥근 판", "start")
    f.text(1270, 90, "옆에서 본 받침점(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 8.0, 1290, 190
    fig_x = lambda z: x0 + (z + 6) * k                                               # noqa: E731
    f.raw(f'<rect x="{fig_x(-6):.1f}" y="{y - 3}" width="{SK_AX * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 40), (0, Z_PL, "받침틀", 46), (Z0, Z1, "널판", 30), (Z_CAP0, Z_CAP1, "마개", 22))):
        f.raw(f'<rect x="{fig_x(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fig_x((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"흔들림: 가로에서 양쪽으로 {TH:.0f}도", f"꼬치: {CUT_TXT}", "흐린 선 모양은 반대쪽 멈춤에 닿은 자세")):
        f.text(1270, 320 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (380, 390, 3.4), "plank": (970, 240, 3.4), "cap": (970, 520, 5.0)}
    more = {"frame": [f"멈춤 기둥과 널판 앞뒤 {Z1:g}, 판 {Z_PL:g}, 굴대 지름 {2 * POST_R:g}"], "plank": [f"두께 {Z1 - Z0:g}, 널 폭 {2 * HH:g}, 가운데 구멍 {BORE:g}"],
            "cap": [f"막힌 구멍 지름 {K.FIT_D:g}"]}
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
            g.text(cx, cy + hh * s + 36 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "세 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    fr, st, pl, cap = q["틀"], q["멈춤"], q["널판"], q["마개"]
    frame = [fr, st]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=frame, sk=H_LOW),
        dict(cap=T[2], old=frame, sk=H_HIGH, sk_old=H_LOW),
        dict(cap=T[3], old=frame, sk=[H_P], sk_old=H_PEG),
        dict(cap=T[4], new=[pl], old=frame, sk_old=[*H_PEG, H_P]),
        dict(cap=T[5], new=[cap], old=[*frame, pl]),
        dict(cap=T[6], old=[*frame, pl, cap], arrows=[(-72, 128, -72, 105), (72, 55, 72, 78)]),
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
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["받침틀"]), *(sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_LOW)]),
        dict(text=T[2], add=[sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_HIGH]),
        dict(text=T[3], add=[sk_(SK_AX, H_P, S["받침점 꼬치"])]),
        dict(text=T[4], add=[pr("plank", m["널판"])]),
        dict(text=T[5], add=[pr("cap", S["마개"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
