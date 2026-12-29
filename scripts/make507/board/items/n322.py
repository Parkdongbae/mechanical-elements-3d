# 322 삼각자 평행자 — 출력만으로 만들기
# 직사각형을 대각선으로 자른 두 삼각자 A, B. B 를 눕힌 뒤판에 꼬치로 붙들고 A 를 빗변끼리 맞댄 채 밀면 A 는 돌지 않고 옮겨 가, 윗변이 처음 자리와 늘 평행함을 평행선 막대 셋으로 확인.
# 원본: src/mm507/models/m322.ts, 키트 src/mm507/kit/k322.ts, 설계표 docs/mm507-sheets/322.md.
# 원본과 같은 것: 가로 세로 비 1.5 의 직사각형을 대각선으로 자른 두 삼각자, B 는 붙잡고 A 를 빗변 따라 두 번 밂, 선 셋(처음 선과 두 번)이 평행, 돌지 않음.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 크기를 약 2.4배, 종이 위의 선 대신 구멍에 꽂는 평행선 막대 셋, 빗변에 비탈진 혀와 홈, B 손잡이 대신 꼬치 셋, 손잡이는 빗변 가까이의 긴 손잡이.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽(뒤판의 위), z 위(뒤판 앞면 = 0, 뒤판은 z -6~0). A 의 옮김은 sy(윗변이 내려온 길이): (-1.5 sy, -sy).
import itertools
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
import stroke_font as SF  # noqa: E402

NO = 322
NAME = "삼각자 평행자"
MODEL = "m322"

# ═════════════════ 원본 값(kit/k322.ts K322, 모델 단위) ═════════════════
M_W, M_H, M_STEP = 1.14, 0.76, 0.12

# ═════════════════ 크기와 자리 ═════════════════
W, H = 135.0, 90.0                                    # 직사각형(원본과 같은 비 1.5)
BX0, BY0 = -35.0, 55.0                                # 직사각형의 왼쪽 아래(B 와 처음 A)
BX1, BY1 = BX0 + W, BY0 + H
D = math.hypot(W, H)
U = np.array([W / D, H / D])                          # 빗변을 따라 오른쪽 위로
N = np.array([-H / D, W / D])                         # 빗변에서 A 쪽(왼쪽 위)
STEP_Y = 20.0                                         # 한 번 밀 때 윗변이 내려오는 길이(구멍 두 줄)
STEPS_N = 2                                           # 미는 번수
SY_MAX = STEP_Y * STEPS_N
OVER = 5.0                                            # 막대를 꽂으려고 더 밀어 두는 길이
T = 9.0                                               # 두 삼각자 두께
TIPR = 3.0                                            # 모서리 둥글림
CUT_X, CUT_Y = 12.0, 8.0                              # B 의 뾰족한 두 끝을 잘라 낸 길이(왼쪽 아래는 x, 오른쪽 위는 y)

# 혀(A)와 홈(B): (빗변에서 B 쪽으로 들어간 길이 t, 높이 z)
T_D, T_R = 2.5, 2.5                                   # 혀의 깊이, 뿌리 높이(끝 높이는 뿌리 + 깊이)
GAP_T, GAP_Z = 0.8, 1.1                               # 홈이 혀보다 더 깊은 길이, 더 높은 길이
TS0, TS1 = 10.0, 154.0                                # A 의 혀가 있는 빗변의 구간(A 좌표의 빗변 거리)

# 손잡이(A)
S_KNOB, P_KNOB = 102.0, 9.0                           # 빗변을 따라, 빗변에서
KNOB_R, KNOB_TOP = 7.0, 38.0
KNOB = tuple(np.array([BX0, BY0]) + S_KNOB * U + P_KNOB * N)

# B 를 붙잡는 꼬치
B_HOLES = ("J5", "K5", "L5", "L6", "M7", "O8", "P9", "R10", "S11", "T9", "T10", "T11")
SK_LEN = 15
RINGS = {2: 0, 4: 0}
BUY = []

# 평행선 막대
STRIP_W, STRIP_T = 9.6, 3.0
PIN_D = round(K.SKEWER_D - 0.4, 3)                    # 뒤판 구멍(꼭 끼는 크기)보다 헐겁게: 손으로 뺐다 꽂음
PIN_L = 5.0
STRIP_HOLES = (("H14", "S14"), ("E12", "P12"), ("B10", "M10"))
STRIP_END = 6.0

SKEWERS = [dict(len=SK_LEN, count=len(B_HOLES), use="삼각자 B 를 뒤판에 붙들기", at=list(B_HOLES))]


# ═════════════════ 도우미 ═════════════════
def shift(g, sy):
    return affinity.translate(g, -1.5 * sy, -sy)


def move(m, sy, dz=0.0):
    return m.translate((-1.5 * sy, -sy, dz))


def pt(s, t=0.0):
    """빗변을 따라 s, 빗변에서 A 쪽으로 t(B 쪽이면 빼기)인 평면 점"""
    return tuple(np.array([BX0, BY0]) + s * U + t * N)


def swept(prof, s0, s1):
    """(B 쪽 깊이 t, 높이 z) 단면을 빗변을 따라 s0 에서 s1 까지 늘인 입체"""
    m = K.prism(Polygon(prof), 0.0, s1 - s0)
    ex, ey, ez = (-N[0], -N[1], 0.0), (0.0, 0.0, 1.0), (-U[0], -U[1], 0.0)
    o = pt(s1)
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float((o[0], o[1], 0.0)[i])] for i in range(3)])


def round_c(g, r=TIPR):
    return g.buffer(-r, 32).buffer(r, 32)


def a_plan():
    return round_c(Polygon([(BX0, BY0), (BX1, BY1), (BX0, BY1)]))


def b_plan():
    g = Polygon([(BX0, BY0), (BX1, BY0), (BX1, BY1)]).intersection(box(BX0 + CUT_X, BY0, BX1, BY1 - CUT_Y))
    return round_c(g, 2.0)


def engrave(m, g, depth=0.8):
    return m - K.prism(g, T - depth, T + 1.0)


def arrow_plan():
    """빗변과 나란히 왼쪽 아래를 가리키는 화살표"""
    pts = [pt(76, 19), pt(44, 19), pt(44, 23), pt(30, 15.5), pt(44, 8), pt(44, 12), pt(76, 12)]
    return Polygon(pts).buffer(0)


def a_text():
    return SF.text_shape("A", 14.0, BX0 + 32.0, BY1 - 30.0, anchor="middle", stroke=2.4)


def b_text():
    return SF.text_shape("B", 14.0, BX1 - 32.0, BY0 + 18.0, anchor="middle", stroke=2.4)


def hyp_line():
    """B 의 윗면, 빗변에서 조금 안쪽에 새긴 줄(원본의 붉은 빗변 띠)"""
    return Polygon([pt(30, -2.2), pt(140, -2.2), pt(140, -3.2), pt(30, -3.2)])


@lru_cache(None)
def a_solid():
    """A: 처음 자리(sy 0). 혀와 손잡이가 한 몸"""
    m = K.prism(a_plan(), 0.0, T)
    m = m + swept([(-0.6, 0.0), (T_D, 0.0), (T_D, T_R + T_D), (0.0, T_R), (-0.6, T_R)], TS0, TS1)
    prof = [(0.0, T - 0.5), (KNOB_R + 1.5, T - 0.5), (KNOB_R + 1.5, T), (KNOB_R, T + 1.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    m = m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KNOB[0], KNOB[1], 0.0))
    m = engrave(m, unary_union([a_text(), arrow_plan()]))
    return m


@lru_cache(None)
def b_solid():
    m = K.prism(b_plan(), 0.0, T)
    d = T_D + GAP_T
    groove = swept([(-1.0, -1.0), (d, -1.0), (d, T_R + d + GAP_Z), (0.0, T_R + GAP_Z), (-1.0, T_R + GAP_Z - 1.0)], -10.0, D + 10.0)
    m = m - groove
    m = m - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in B_HOLES]), -1.0, T + 1.0)
    return engrave(m, unary_union([b_text(), hyp_line()]))


def strip_plan(k):
    (a, b) = (K.hole(h) for h in STRIP_HOLES[k])
    return box(a[0] - STRIP_END, a[1] - STRIP_W / 2, b[0] + STRIP_END, a[1] + STRIP_W / 2)


@lru_cache(None)
def strip_solid(k):
    """k 번째 평행선 막대(0 부터). 핀 둘이 뒤판 구멍에"""
    m = K.prism(strip_plan(k).buffer(-1.5).buffer(1.5), 0.0, STRIP_T)
    for h in STRIP_HOLES[k]:
        c = K.hole(h)
        m = m + mf.Manifold.cylinder(PIN_L - 0.7, PIN_D / 2, PIN_D / 2, 48).translate((c[0], c[1], -(PIN_L - 0.7)))
        m = m + mf.Manifold.cylinder(0.7, PIN_D / 2 - 0.6, PIN_D / 2, 48).translate((c[0], c[1], -PIN_L))
    return m


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def skewer_solid(h):
    c = K.hole(h)
    return mf.Manifold.cylinder(float(SK_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((c[0], c[1], -K.BOARD_T))


# ═════════════════ 평행 ═════════════════
def top_edge(sy):
    """A 의 윗변(곧은 부분) 두 끝"""
    g = shift(a_plan(), sy)
    y = g.bounds[3]
    pts = [p for p in g.exterior.coords if abs(p[1] - y) < 1e-6]
    return min(pts), max(pts)


def turn_max():
    """맞대지 않고 혀와 홈의 헐거움 안에서 A 가 돌 수 있는 각(도)과 윗변 끝의 어긋남(mm)"""
    loose = GAP_Z                                     # 빗면에 닿을 때까지 떨어지는 거리
    L = contact(SY_MAX + OVER)[1] - contact(SY_MAX + OVER)[0]
    a = math.atan(loose / L)
    return math.degrees(a), W * math.tan(a)


def contact(sy):
    """맞닿는 빗변 구간(B 좌표의 빗변 거리)"""
    ss = sy * D / H
    b = b_plan()
    sb = [np.dot(np.array(p) - (BX0, BY0), U) for p in b.exterior.coords if abs(np.dot(np.array(p) - (BX0, BY0), N)) < 0.05]
    return max(min(sb), TS0 - ss), min(max(sb), TS1 - ss)


def push_model(sy, mu, delta, load=1.0, mass=0.040):
    """A 를 손잡이에서 빗변에 delta 도 비스듬히 밀 때. 돌려줌 (마찰 mu 에서 짐 load 를 이기는 손 힘 N, 잠기기 시작하는 마찰). delta 가 더하기면 B 쪽으로 기울여 밈.
    빗변의 곧은 면(수직)과 혀의 45도 비탈면이 양 끝에서 버틴다고 봄. 비탈면은 마찰이 2.41배(비탈에 1.41배, A 밑의 책상에 1배)"""
    ss = sy * D / H
    s0, s1 = contact(sy)
    L, mid = s1 - s0, (s0 + s1) / 2 + ss                 # A 좌표의 빗변 거리
    d = math.radians(delta)
    F_in = math.sin(d)                                    # B 쪽
    arm = P_KNOB * math.cos(d) + abs(S_KNOB - mid) * abs(math.sin(d))
    S = max(abs(F_in), 2 * arm / L)
    n_face, n_slope = (S + F_in) / 2, (S - F_in) / 2
    k = n_face + 2.41 * n_slope
    free = math.cos(d) - mu * k
    R = load + mu * mass * 9.81
    return (R / free if free > 0 else float("inf")), math.cos(d) / k


DELTAS = (-15.0, 0.0, 15.0)


def lock_table():
    out = {}
    for sy in (0.0, STEP_Y, SY_MAX, SY_MAX + OVER):
        for d in DELTAS:
            out[f"{sy:g} mm 민 자리, {d:g}도"] = push_model(sy, 0.5, d)[1]
    return out


# ═════════════════ 끼임 ═════════════════
def nip_bodies(k):
    def f(e):
        fat = lambda g: g.buffer(e) if e else g                                  # noqa: E731
        out = {"삼각자 A": ("a", fat(a_plan()), T), "손잡이": ("a", fat(Point(*KNOB).buffer(KNOB_R, 32)), KNOB_TOP),
               "삼각자 B": ("fix", fat(b_plan()), T)}
        for i in range(k + 1):
            out[f"평행선 막대 {i + 1}"] = ("fix", fat(strip_plan(i)), STRIP_T)
        return out
    return f


def nip(k):
    path = X.Path(f"{k + 1}번 막대에 A 를 맞춤", lambda t, e: {"a": (0.0, (-1.5 * t, -t))}, STEP_Y * k, STEP_Y * k + OVER, "swing",
                  hand=[("a", KNOB)], same="A 는 빗변을 따라 곧게만 가므로 뽑기 오차로 길이 안 바뀜")
    g = 0.3
    play = {"a": [(0.0, g * N[0], g * N[1]), (0.0, -g * N[0], -g * N[1])]}
    skip = {frozenset(("삼각자 A", "삼각자 B")): "빗변이 맞닿아 나란히 미끄러질 뿐 틈이 줄지 않음", frozenset(("손잡이", "삼각자 B")): "손잡이는 B 보다 29 mm 위에 있음"}
    return X.Pinch(nip_bodies(k), [path], plays=play, skip=skip)


def nip_result():
    res = []
    for k in range(3):
        p = nip(k)
        res.append(p.merge([p.run(0, 1)]))
    ok = all(r["ok"] for r in res)
    text = f"막대 1번에 맞출 때 지름 16 {res[0]['F16']:.1f}, 가는 손가락 {res[0]['F10']:.1f} 뉴턴; 2번 {res[1]['F16']:.1f}, {res[1]['F10']:.1f}; 3번 {res[2]['F16']:.1f}, {res[2]['F10']:.1f}. 빗변끼리는 틈이 줄지 않아 셈에서 뺌"
    return dict(ok=ok, text=text)


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"{SK_LEN} mm {len(B_HOLES)}개"
HOLE_TXT = ", ".join(B_HOLES)
GUIDE = dict(
    principle="직사각형 판을 대각선으로 자르면 직각 삼각형 두 개가 돼요. 삼각자 B 를 꼼짝 못 하게 붙들고, 삼각자 A 를 긴 변(빗변)끼리 맞댄 채 밀어요. "
              "A 는 빙 돌지 않고 비스듬히 미끄러져 가기만 해요. 그래서 A 의 윗변은 처음과 방향이 같아요. 처음 자리의 선과, 밀고 나서 윗변을 따라 놓은 선은 서로 만나지 않는 평행선이 돼요.",
    steps=[
        "지름 5 mm 대나무 꼬치를 꼬치 자르기 표대로 15 mm 12개 잘라요. 자른 끝은 사포로 다듬어요.",
        "뒤판을 바닥판에서 위로 빼서 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요. 바닥판은 쓰지 않아요.",
        "A 의 긴 변 밑에 튀어나온 혀를 B 의 긴 변 밑 홈에 끼워요. B 의 오른쪽 위 끝에서 넣어, 두 삼각자가 직사각형이 되게 맞춰요.",
        "두 삼각자를 뒤판에 올려놓고 B 의 구멍 열두 개를 뒤판의 J5, K5, L5, L6, M7, O8, P9, R10, S11, T9, T10, T11 구멍에 맞춰요. 15 mm 꼬치 12개를 책상에 닿을 때까지 눌러 꽂아요.",
        "평행선 막대 하나를 A 의 윗변 바로 위에 놓고 핀 둘을 H14, S14 구멍에 꽂아요. 윗변이 막대에 꼭 닿아요.",
        "A 의 손잡이를 잡고 B 쪽으로 살짝 누르며 왼쪽 아래로 조금 넉넉히 밀어요. 둘째 막대를 E12, P12 구멍에 꽂고, A 를 도로 밀어 올려 막대에 닿게 해요.",
        "한 번 더 밀고 셋째 막대를 B10, M10 구멍에 꽂아 A 를 맞춰요. 세 막대가 모두 평행하고, A 의 윗변이 막대 전체에 빈틈없이 닿는지 봐요.",
    ],
    ask=["A 를 B 에서 살짝 떼어 조금 돌린 채 막대에 대 보세요. 윗변의 양 끝이 함께 닿나요? 왜 그럴까요?",
         "B 를 꼬치로 꽂기 전에 두 삼각자 밑에 종이를 깔아 보세요. A 를 밀면서 윗변을 따라 연필로 선을 그으면, 그은 선들은 왜 서로 만나지 않을까요?"],
    simplify=[
        "원본의 사각형(가로 57 mm, 세로 38 mm)은 손으로 다루기에 작아서 가로 135 mm, 세로 90 mm 로 크게 했어요. 가로와 세로의 비는 같아요.",
        "종이에 긋는 선 대신 구멍에 꽂는 평행선 막대 셋을 놓아요. 막대는 구멍 줄을 따라 서로 평행해요. 한 번에 윗변이 20 mm 내려와요.",
        "원본의 두 삼각자는 맞닿기만 해요. 떨어지거나 들리지 않게 긴 변 밑에 비탈진 혀와 홈을 더했어요. 선은 A 를 B 쪽으로 눌러 두 빗변 면이 맞닿은 채로 움직여야 가장 정확해요.",
        "B 의 손잡이 대신 꼬치 열두 개로 붙들어요. A 의 손잡이는 빗변 가까이로 옮기고 키를 높였어요. B 의 뾰족한 두 끝은 잘라 냈어요.",
    ],
    note="삼각자 A 와 B 는 눕힌 채 뽑아요(받침 없이). 평행선 막대는 핀이 위로 서게 뽑아요. 첫 층이 퍼져 혀가 홈에 안 들어가면 혀 밑 모서리를 칼이나 사포로 살짝 다듬어요. 첫째 막대만 파란색으로 뽑으면 처음 선을 알아보기 쉬워요.",
)


def strip_print():
    m = strip_solid(0).rotate((180.0, 0.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flat_print(m):
    """뽑는 자세. 한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="322-ruler-a.stl", label="삼각자 A(손잡이·혀 한 몸)", count=1, make=lambda: flat_print(a_solid()), pose="눕힌 채 손잡이를 위로 뽑아요"),
    dict(file="322-ruler-b.stl", label="삼각자 B(홈·꼬치 구멍 열둘)", count=1, make=lambda: flat_print(b_solid()), pose="눕힌 채 글자가 위로 가게 뽑아요"),
    dict(file="322-strip.stl", label="평행선 막대(핀 둘)", count=3, make=strip_print, pose="핀이 위로 서게 눕혀 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    on = [K.name_of(*K.hole(h)) == h for h in (*B_HOLES, *[h for p in STRIP_HOLES for h in p])]
    b = b_plan()
    hole_in = min(b.exterior.distance(Point(*K.hole(h))) for h in B_HOLES)
    spans = {tuple(round(float(K.hole(q)[0] - K.hole(p)[0]), 3) for p, q in (h,)) for h in STRIP_HOLES}
    rows.add("자리: B 의 꼬치와 막대 핀이 뒤판 구멍 위, B 의 구멍 둘레 살, 모두 뒤판 안", all(on) and hole_in - K.FIT_D / 2 >= K.MIN_WALL and len(spans) == 1
             and shift(a_plan(), SY_MAX + OVER).bounds[0] >= K.BOARD_X[0] and shift(a_plan(), SY_MAX + OVER).bounds[1] >= K.BOARD_Y[0] and BX1 <= K.BOARD_X[1] and BY1 <= K.BOARD_Y[1],
             f"B 꼬치 {', '.join(B_HOLES)}, 막대 핀 " + ", ".join("·".join(h) for h in STRIP_HOLES) + f". 구멍에서 B 가장자리까지 살 {hole_in - K.FIT_D / 2:.1f} mm. A 를 끝까지 밀어도 왼쪽 {shift(a_plan(), SY_MAX + OVER).bounds[0]:.1f}, 아래 {shift(a_plan(), SY_MAX + OVER).bounds[1]:.1f} mm 로 뒤판 안")
    E = [top_edge(sy) for sy in (0.0, STEP_Y, SY_MAX)]
    flat_ = max(abs(p[1] - q[1]) for p, q in E)
    down = [E[i][0][1] - E[i + 1][0][1] for i in range(STEPS_N)]
    side = [E[i][0][0] - E[i + 1][0][0] for i in range(STEPS_N)]
    lines = [strip_plan(k).bounds[1] for k in range(3)]
    gaps = [lines[k] - E[k][0][1] for k in range(3)]
    rows.add("요점: A 를 빗변 따라 밀어도 윗변은 수평 그대로(평행 이동), 두 번 모두 같은 거리, 세 막대가 윗변 자리마다 꼭 맞음", flat_ < 1e-6 and max(abs(d - STEP_Y) for d in down) < 1e-6 and max(abs(s - 1.5 * STEP_Y) for s in side) < 1e-6 and abs(W / H - M_W / M_H) < 1e-9 and max(abs(g - gaps[0]) for g in gaps) < 1e-6 and 0.0 <= gaps[0] <= 0.3,
             f"윗변 두 끝의 높이 차 {flat_:.4f} mm. 한 번 밀 때 아래로 {down[0]:g}, 왼쪽으로 {side[0]:g} mm(가로가 세로의 {side[0] / down[0]:.2f}배, 원본 직사각형의 비 {M_W / M_H:.2f}). 빗변을 따라 {math.hypot(down[0], side[0]):.1f} mm. 막대 아랫변과 윗변 틈 세 곳 모두 {gaps[0]:.2f} mm")
    ang, dev = turn_max()
    rows.add("맞대지 않고 헐거움만큼 돌아도 윗변 끝 어긋남이 3 mm 아래(맞대고 밀면 0)", dev <= 3.0, f"혀와 홈의 헐거움 {GAP_Z:g} mm 안에서 가장 크게 {ang:.2f}도, 135 mm 윗변 끝이 {dev:.2f} mm 어긋남. 빗변 면을 맞댄 채 밀면 A 는 B 면을 따라가므로 0")
    # 겹침: 막대는 꽂은 상태로, A 는 그 막대 위로는 안 감
    st = {"뒤판": board_solid(), "삼각자 B": b_solid(), **{f"꼬치 {h}": skewer_solid(h) for h in B_HOLES}}
    worst, who, n = 0.0, "", 0
    for k in range(3):
        cur = dict(st)
        cur.update({f"막대 {i + 1}": strip_solid(i) for i in range(k + 1)})
        poses = [round(float(v), 3) for v in np.linspace(STEP_Y * k, SY_MAX + OVER, 9)]
        v, w, m = X.overlap(cur, lambda s: {"삼각자 A": move(a_solid(), s)}, poses)
        n += m
        if v > worst:
            worst, who = v, w
    rows.add("입체 겹침 0(막대를 하나씩 꽂으며 A 를 끝까지 밀고 당길 때)", worst <= X.TOL_V, f"{n}자세 겹침 최대 {worst:.4f} 세제곱 mm{(' (' + who + ')') if worst > 1e-6 else ''}")
    A, B = a_solid(), b_solid()
    away = X.first_stop(A, [B], d=(float(N[0]), float(N[1]), 0.0))
    up = X.first_stop(A, [B], d=(0.0, 0.0, 1.0))
    rows.add("안 빠짐: A 가 B 에서 옆으로 떨어지거나 위로 들리면 혀가 홈의 비탈에 걸림", away[1] > 0.5 and up[1] > 0.5 and away[0] <= 1.5 and up[0] <= 1.5,
             f"옆으로 {away[0]:.2f} mm, 위로 {up[0]:.2f} mm 에서 닿고, 0.4 mm 더 가면 막힌 부피 {away[1]:.1f}, {up[1]:.1f} 세제곱 mm. 빗변의 끝 방향으로는 빠지므로 끼우고 뺄 때만 끝에서 넣음")
    d = T_D + GAP_T
    tongue = Polygon([(0.0, 0.0), (T_D, 0.0), (T_D, T_R + T_D), (0.0, T_R)])
    lip = Polygon([(0.0, T_R + GAP_Z), (d, T_R + d + GAP_Z), (d, T), (0.0, T)])
    back = box(d, 0.0, d + 5.0, T)
    side_gap = min(tongue.buffer(0.3).distance(lip.buffer(0.3)), tongue.buffer(0.3).distance(back.buffer(0.3)))
    pin_gap = (K.FIT_D - PIN_D) / 2
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 혀가 홈에 남고 막대 핀이 들어감", side_gap > 0.0 and pin_gap >= 0.2,
             f"혀와 홈의 비탈·속벽 사이 {side_gap:.2f} mm 남음. 핀 지름 {PIN_D:g}, 뒤판 구멍 {K.FIT_D:g}, 한쪽 {pin_gap:.3f} mm. 빗변 면끼리는 맞닿게 그려 0.3 씩 커도 A 가 0.6 mm 비켜설 뿐임")
    rows.pinch(nip_result())
    tbl = {"삼각자 A": {m: {k: push_model(SY_MAX + OVER, m, d_)[0] for k, d_ in zip(("15도 떼는 쪽", "곧게", "15도 누르는 쪽"), DELTAS)} for m in (0.2, 0.3, 0.5)}}
    for sy in (0.0, STEP_Y, SY_MAX):
        for m in (0.2, 0.3, 0.5):
            for k, d_ in zip(("15도 떼는 쪽", "곧게", "15도 누르는 쪽"), DELTAS):
                tbl["삼각자 A"][m][k] = max(tbl["삼각자 A"][m][k], push_model(sy, m, d_)[0])
    rows.add(*X.hand_row(tbl, "손 힘(A 밑의 마찰과 1 뉴턴 짐)"))
    lk = lock_table()
    low = min(lk.items(), key=lambda q: q[1])
    rows.add(*X.lock_row({"삼각자 A": lk}))
    L = contact(SY_MAX + OVER)[1] - contact(SY_MAX + OVER)[0]
    lip_n = X.HOLD / 2
    sig_t = lip_n * T_D / (12.0 * T_R ** 2 / 6)
    sig_l = lip_n * T_D / (12.0 * (T - (T_R + T_D + GAP_Z + GAP_T)) ** 2 / 6)
    sig_pin = (X.HOLD / 2) * 1.5 / (math.pi * PIN_D ** 3 / 32)
    sig_knob = X.HOLD * (KNOB_TOP - T) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    sig_sk = X.HOLD * T / (math.pi * K.SKEWER_D ** 3 / 32) / 3
    rows.stress([("A 의 혀(끝에서 12 mm 가 나눠 받음)", sig_t, X.LIM_X), ("B 의 홈 윗턱", sig_l, X.LIM_X), ("막대 핀의 뿌리", sig_pin, X.LIM_X), ("손잡이 뿌리", sig_knob, X.LIM_X), ("B 꼬치(하나에 셋 몫)", sig_sk, X.LIM_SK)],
                note=f"손잡이를 옆으로 세게 밀 때. 빗변이 맞닿는 길이는 적어도 {L:.0f} mm")
    foot = b_plan()
    pts = [(*pt(s), z) for s in np.linspace(contact(0)[0], contact(0)[1], 5) for z in (1.0, T_R + T_D)]
    pull = X.anchor_pull(foot, [K.hole(h) for h in B_HOLES], {"빗변": pts})
    rows.pegs(pull, len(B_HOLES))
    fg = (99.0, "")
    for k in range(3):
        others = {"삼각자 B": b_solid(), **{f"막대 {i + 1}": strip_solid(i) for i in range(k + 1)}}
        for sy in np.linspace(STEP_Y * k, SY_MAX + OVER, 5):
            q = X.finger_gap((KNOB[0] - 1.5 * sy, KNOB[1] - sy), KNOB_R, KNOB_TOP, others)
            fg = min(fg, q)
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    far = D + 20.0
    path = X.assembly([b_solid()], [("A 를 홈 끝에서 밀어 넣음", a_solid(), (float(U[0]), float(U[1]), 0.0), far)])
    base = [board_solid(), b_solid(), a_solid(), *(skewer_solid(h) for h in B_HOLES)]
    path += X.assembly([board_solid()], [("두 삼각자를 뒤판에 놓음", a_solid() + b_solid(), (0.0, 0.0, 1.0), 20.0)])
    path += X.assembly([board_solid(), a_solid(), b_solid()], [(f"꼬치 {h}", skewer_solid(h), (0.0, 0.0, 1.0), 16.0) for h in B_HOLES])
    for k in range(3):
        path += X.assembly([board_solid(), b_solid(), move(a_solid(), STEP_Y * k + OVER), *(strip_solid(i) for i in range(k))], [(f"막대 {k + 1}", strip_solid(k), (0.0, 0.0, 1.0), 12.0)])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(혀는 홈 끝에서, 막대와 꼬치는 위에서)", max(v for _, v in path) <= X.TOL_V,
             f"{len(path)}가지, 겹침 최대 {max(v for _, v in path):.4f} 세제곱 mm")
    # 요점 보임: 원본을 처음 볼 때의 눈 자리(모델은 눕혀져 있어 모델의 y 가 여기의 z)
    ctr = np.array([(BX0 + BX1) / 2 - 1.5 * STEP_Y, (BY0 + BY1) / 2 - STEP_Y, T])
    mv_ = np.array([0.0, -(2.04 - 0.24), 3.358 - 0.24]) * 50.0
    eye = tuple(ctr + mv_)
    items = {
        "A 윗변": lambda s: [(x, shift(a_plan(), s).bounds[3] - 1.0, T + 0.05) for x in np.linspace(top_edge(s)[0][0] + 1, top_edge(s)[1][0] - 1, 30)],
        "빗변 줄": lambda s: [(*pt(q, -2.7), T - 0.8 + 0.05) for q in np.linspace(35, 135, 30)],
        "처음 막대": lambda s: [(x, strip_plan(0).bounds[3] - 2.0, STRIP_T + 0.05) for x in np.linspace(strip_plan(0).bounds[0] + 4, strip_plan(0).bounds[2] - 4, 30)],
    }
    got = X.seen(items, lambda s: [move(a_solid(), s), b_solid(), strip_solid(0)], [float(v) for v in np.linspace(0, SY_MAX, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 멈춤 고리 없음", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_LEN - K.BOARD_T <= 40 and SK_LEN == K.BOARD_T + T and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 앞으로 {SK_LEN - K.BOARD_T:g} mm 나와 B 윗면과 같은 높이, 뒤 끝은 뒤판 뒷면과 나란함")
    cut = [(int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", Tx[0])]
    used = [(int(p), int(q)) for t_ in Tx[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[p["label"] + " " + p["pose"] for p in PARTS], *[q["use"] for q in SKEWERS]]
    bad = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    names = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not bad and cut == used == [(SK_LEN, len(B_HOLES))] and 4 <= len(Tx) <= 7 and names == set(B_HOLES) | {h for p in STRIP_HOLES for h in p}
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used} {names}")
    return rows.rows


# ═════════════════ 그림 ═════════════════
def a_fig(sy):
    return unary_union([shift(a_plan(), sy), shift(Point(*KNOB).buffer(KNOB_R, 32), sy)])


def knob_c(sy):
    return (KNOB[0] - 1.5 * sy, KNOB[1] - sy)


def draw_assembly():
    f = K.Fig(1180, 930)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(A 를 두 번 민 뒤)", "h", "start", px=True)
    f.at(590, 830, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    for k in range(3):
        f.printed(strip_plan(k), 0.95)
    f.path(a_plan(), "none", "#94a3b8", 1.4)
    f.printed(b_plan(), 0.9)
    f.printed(shift(a_plan(), SY_MAX), 0.9)
    for sy, c in ((0.0, "#94a3b8"), (SY_MAX, "#334155")):
        f.path(Point(*knob_c(sy)).buffer(KNOB_R, 32), "none", c, 1.4)
    f.path(shift(a_text(), SY_MAX), "#334155", "none", 0)
    f.path(b_text(), "#334155", "none", 0)
    f.path(shift(arrow_plan(), SY_MAX), "#facc15", "#a16207", 1.0)
    f.path(hyp_line(), "#c8553d", "none", 0)
    side = {"T9": (8.0, -1.2), "T10": (8.0, -1.2), "T11": (8.0, -1.2), "L5": (6.0, -6.5), "J5": (0.0, -8.0), "K5": (0.0, -8.0), "L6": (-6.0, 0.0)}
    for h in B_HOLES:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        dx, dy = side.get(h, (0.0, 4.5))
        f.text(x + dx, y + dy, h, "hn")
    for p in STRIP_HOLES:
        for h in p:
            x, y = K.hole(h)
            f.path(Point(x, y).buffer(PIN_D / 2, 16), "#475569", "none", 0)
            f.text(x, y + 6.0, h, "hn")
    f.label(-70, 32, -104, -4, "삼각자 A(밀어요)", "start", "s")
    f.label(80, 75, 60, -4, "삼각자 B(꼬치로 붙들어요)", "start", "s")
    f.label(60, 150, 70, 177, "평행선 막대 1", "start", "s")
    f.label(10, 130, -10, 177, "평행선 막대 2", "start", "s")
    f.label(-75, 110, -100, 177, "평행선 막대 3", "start", "s")
    f.text(0, -16, "회색 선 = A 의 처음 자리. 두 번 밀면 윗변이 막대 1, 2, 3 자리에 차례로 평행하게 와요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 760)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def show(plan, holes, cx, cy, s, title, dims, extra=()):
        b = plan.bounds
        mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        g = affinity.translate(plan, -mx, -my)
        f.at(cx, cy, s)
        f.text(cx, cy - (b[3] - b[1]) / 2 * s - 16, title, "t", "middle", px=True)
        f.printed(g, 1.0)
        for q, fill in extra:
            f.path(affinity.translate(q, -mx, -my), fill, "none", 0)
        for h in holes:
            f.path(Point(K.hole(h)[0] - mx, K.hole(h)[1] - my).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 0.8)
        for x0, y0, x1, y1, t, off in dims:
            f.dimension(x0 - mx, y0 - my, x1 - mx, y1 - my, t, off)

    show(a_plan(), (), 290, 260, 2.6, "삼각자 A(두께 9, 손잡이와 혀 한 몸)", [(BX0, BY0 - 4, BX1, BY0 - 4, "135", (0, 14)), (BX0 - 4, BY0, BX0 - 4, BY1, "90", (-12, 0))],
         [(unary_union([a_text(), arrow_plan()]), "#334155"), (Point(*KNOB).buffer(KNOB_R, 32), "#fde68a")])
    show(b_plan(), B_HOLES, 860, 260, 2.6, "삼각자 B(두께 9, 홈과 꼬치 구멍 열둘)", [(BX0 + CUT_X, BY0 - 4, BX1, BY0 - 4, f"{BX1 - BX0 - CUT_X:.0f}", (0, 14))],
         [(unary_union([b_text(), hyp_line()]), "#334155")])
    a, b = strip_plan(0).bounds[0], strip_plan(0).bounds[2]
    show(strip_plan(0), (), 330, 520, 3.4, f"평행선 막대 3개(두께 {STRIP_T:g}, 핀 지름 {PIN_D:g}, 핀 길이 {PIN_L:g})",
         [(a, strip_plan(0).bounds[1] - 4, b, strip_plan(0).bounds[1] - 4, f"{b - a:.0f}(핀 사이 {K.hole(STRIP_HOLES[0][1])[0] - K.hole(STRIP_HOLES[0][0])[0]:.0f})", (0, 14))],
         [(Point(*K.hole(h)).buffer(PIN_D / 2, 24), "#475569") for h in STRIP_HOLES[0]])
    # 혀와 홈의 옆모습
    f.at(830, 560, 11.0)
    f.text(830, 450, "빗변을 잘라 본 모습(왼쪽 A, 오른쪽 B)", "t", "middle", px=True)
    d = T_D + GAP_T
    f.path(Polygon([(-7, 0), (T_D, 0), (T_D, T_R + T_D), (0, T_R), (0, T), (-7, T)]), "#fde68a", "#b45309", 1.2)
    f.path(Polygon([(d, 0), (d, T_R + d + GAP_Z), (0, T_R + GAP_Z), (0, T), (10, T), (10, 0)]), "#bfdbfe", "#1d4ed8", 1.2)
    f.text(-3.5, 6, "A", "t")
    f.text(7, 4, "B", "t")
    f.text(1.2, -1.8, "A 의 혀가 B 밑의 홈에 걸려요", "s")
    K.notes(f, 640, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    far = lambda g: affinity.translate(g, 12 * U[0], 12 * U[1])                  # noqa: E731
    s = [strip_plan(k) for k in range(3)]
    arrow = lambda p, q: (p[0], p[1], q[0], q[1])                                 # noqa: E731
    c0, c1 = pt(95, 30), pt(60, 30)
    push = lambda sy: arrow((c0[0] - 1.5 * sy, c0[1] - sy), (c1[0] - 1.5 * sy, c1[1] - sy))       # noqa: E731
    pair = unary_union([b_plan(), a_fig(0.0)])
    steps = [
        dict(cap=Tx[0], text=[(0, 95, "15 mm 꼬치 12개")]),
        dict(cap=Tx[1], text=[(0, 95, "뒤판을 눕혀요"), (0, 82, "(위에서 본 모습)")]),
        dict(cap=Tx[2], old=[b_plan()], new=[far(a_fig(0.0))], arrows=[arrow(pt(130, 50), pt(95, 50))]),
        dict(cap=Tx[3], old=[pair], sk=list(B_HOLES)),
        dict(cap=Tx[4], old=[pair], sk_old=list(B_HOLES), new=[s[0]], text=[(25, 149, "H14, S14")]),
        dict(cap=Tx[5], old=[b_plan(), s[0], a_fig(STEP_Y)], sk_old=list(B_HOLES), new=[s[1]], arrows=[push(0)], text=[(-5, 129, "E12, P12")]),
        dict(cap=Tx[6], old=[b_plan(), s[0], s[1], a_fig(SY_MAX)], sk_old=list(B_HOLES), new=[s[2]], arrows=[push(STEP_Y)], text=[(-35, 109, "B10, M10")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    pr = lambda f_, m: dict(kind="print", file=f"322-{f_}.stl", solid=m)           # noqa: E731
    return dict(turn=0, view=dict(az=0, el=14, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[]),
        dict(text="A 의 긴 변 밑의 혀를 B 의 홈에 끼워요. B 의 오른쪽 위 끝에서 넣어 왼쪽 아래로 밀어요. 그림의 A 는 두 번 민 자리에 있어요.", add=[pr("ruler-b", b_solid()), pr("ruler-a", move(a_solid(), SY_MAX))]),
        dict(text=Tx[3], add=[dict(kind="skewer", len=SK_LEN, at=h, solid=skewer_solid(h)) for h in B_HOLES]),
        dict(text=Tx[4] + " 그림의 A 는 두 번 민 뒤의 자리예요.", add=[pr("strip", strip_solid(0))]),
        dict(text=Tx[5] + " 그림의 A 는 두 번 민 뒤의 자리예요.", add=[pr("strip", strip_solid(1))]),
        dict(text=Tx[6] + " 그림의 A 는 두 번 민 뒤의 자리예요.", add=[pr("strip", strip_solid(2))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
