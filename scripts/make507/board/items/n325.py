# 325 평행사변형 평행자 — 출력만으로 만들기
# 곧은 자 A, B 를 길이가 같은 팔 C 둘로 잇는다. 눕힌 뒤판에 B 를 붙들고 A 를 밀면 A 는 돌지 않고 원호를 따라 옮겨 가서, 평행선 막대 넷으로 처음 자리와 늘 평행함을 확인한다.
# 원본: src/mm507/models/m325.ts, 키트 src/mm507/kit/k325.ts, 설계표 docs/mm507-sheets/325.md.
# 원본과 같은 것: 위 자 A(움직임)와 아래 자 B(고정), 길이가 같은 팔 C 둘, A 의 핀은 왼쪽 B 의 핀은 오른쪽, A 를 세 번 밀어 평행한 자리 넷, A 가 앞으로 오며 왼쪽으로 조금 밀림.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 크기 2배(모델 1 = 100 mm), 핀 사이 80 과 팔 130, 두 자 사이 80~50, 종이 위의 선 대신 평행선 막대 넷, A 의 손끝 자리, B 를 잡는 꼬치 하나 더.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽(뒤판의 위), z 위(뒤판 앞면 = 0, 뒤판은 z -6~0). 모델의 z 는 여기의 -y.
# 자세 h = 두 자 가운데 줄 사이, 팔이 자와 이루는 각 th = asin(h / L). A1 = B1 + L(-cos th, sin th).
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
import stroke_font as SF  # noqa: E402

NO = 325
NAME = "평행사변형 평행자"
MODEL = "m325"

# ═════════════════ 원본 값(kit/k325.ts K325, 모델 단위) ═════════════════
M_L, M_P, M_W = 1.16, 0.625, 0.26
M_H = (0.64, 0.53, 0.42, 0.31)

# ═════════════════ 크기와 자리 ═════════════════
L, P = 130.0, 80.0                                    # 팔(핀 사이), 두 자 위의 핀 사이
RL, RW, RT = 200.0, 30.0, 10.0                        # 자의 길이, 폭, 두께
AW, AT = 13.0, 7.0                                    # 팔의 폭, 두께
B_HOLE1, B_HOLE2 = "M3", "U3"                         # B 의 두 핀(팔이 도는 축)
B_HOLDS = ("C2", "C4", "Q2", "Q4", "U2", "U4")        # B 를 잡는 꼬치(B 윗면과 나란해 팔이 그 위를 지남)
B1 = tuple(float(v) for v in K.hole(B_HOLE1))
B2 = tuple(float(v) for v in K.hole(B_HOLE2))
B_X0 = -90.0                                          # 자 B 의 왼쪽 끝
A_PIN = (-90.0, -90.0 + P)                            # A 의 핀 자리(A 가운데에서)
H_STEPS = (80.0, 70.0, 60.0, 50.0)                    # 두 자 가운데 줄 사이(평행선 막대를 놓는 자리)
OVER = 5.0                                            # 막대를 꽂으려고 더 밀어 두는 길이
H_MIN, H_MAX = H_STEPS[-1] - OVER, H_STEPS[0]
PAD_X, PAD_R, PAD_H, PAD_IN, PAD_D = 75.0, 10.0, 4.0, 7.0, 1.5     # 손끝 자리(A 가운데에서 x, 반지름, 높이, 오목한 반지름과 깊이)

Z_ARM0, Z_ARM1 = RT, RT + AT                          # 팔
Z_RING1 = Z_ARM1 + 2.0                                # 팔 위의 멈춤 고리
SK_B, SK_A, SK_H = 25, 15, 15                         # B 핀 꼬치(뒤판까지), A 핀 꼬치(A 에 막힌 구멍), B 잡는 꼬치
Z_B0, Z_A0, Z_H0 = Z_RING1 - SK_B, Z_RING1 - SK_A, RT - SK_H

RINGS = {2: 4, 4: 0}
BUY = []
SKEWERS = [
    dict(len=SK_B, count=2, use="자 B 를 뒤판에 붙들고 팔이 도는 축", at=[B_HOLE1, B_HOLE2]),
    dict(len=SK_H, count=len(B_HOLDS), use="자 B 를 뒤판에 붙들기", at=list(B_HOLDS)),
    dict(len=SK_A, count=2, use="자 A 에 끼워 팔이 도는 축", at=["자 A 의 두 구멍"]),
]

# 평행선 막대
STRIP_W, STRIP_T = 8.0, 3.0
STRIP_PIN_IN = 5.0                                    # 막대 앞 가장자리에서 핀까지
PIN_D = round(K.SKEWER_D - 0.4, 3)
PIN_L = 5.0
STRIP_HOLES = tuple((f"C{r}", f"S{r}") for r in (13, 12, 11, 10))
STRIP_END = 6.0

ARM_T_SIZE = 7.0
LIM_WOBBLE = 2.0                                      # 핀 구멍 헐거움으로 A 가 돌 수 있는 각의 한도(도, 이 번호에서 정함)


# ═════════════════ 자세 ═════════════════
def theta(h):
    return math.asin(h / L)


def a_center(h):
    """A 의 가운데. 핀 A1 = B1 + L(-cos, sin) 이 A 가운데에서 A_PIN[0] 만큼 왼쪽"""
    t = theta(h)
    return (B1[0] - L * math.cos(t) - A_PIN[0], B1[1] + h)


def a_pins(h):
    c = a_center(h)
    return [(c[0] + x, c[1]) for x in A_PIN]


def arm_deg(h):
    """팔의 각(B 핀에서 A 핀 쪽, 도)"""
    return 180.0 - math.degrees(theta(h))


# ═════════════════ 평면 윤곽 ═════════════════
def rect_round(x0, y0, x1, y1, r=2.0):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def a_plan(h=H_MAX):
    c = a_center(h)
    return rect_round(c[0] - RL / 2, c[1] - RW / 2, c[0] + RL / 2, c[1] + RW / 2)


def b_plan():
    return rect_round(B_X0, B1[1] - RW / 2, B_X0 + RL, B1[1] + RW / 2)


def arm_local_plan():
    """B 핀이 원점, +x 쪽으로 L"""
    return LineString([(0, 0), (L, 0)]).buffer(AW / 2, 32)


def arm_plan(k, h):
    b = (B1, B2)[k]
    return affinity.translate(affinity.rotate(arm_local_plan(), arm_deg(h), origin=(0, 0)), *b)


def pad_center(h):
    c = a_center(h)
    return (c[0] + PAD_X, c[1])


def strip_plan(k):
    a, b = (K.hole(q) for q in STRIP_HOLES[k])
    y0 = a[1] - STRIP_PIN_IN
    return rect_round(a[0] - STRIP_END, y0, b[0] + STRIP_END, y0 + STRIP_W, 1.5)


def a_text():
    c = a_center(H_MAX)
    return SF.text_shape("A", 14.0, c[0] + 20.0, c[1] - 7.0, anchor="middle", stroke=2.4)


def b_text():
    return SF.text_shape("B", 14.0, -35.0, B1[1] - 7.0, anchor="middle", stroke=2.4)


def c_text():
    """팔은 B 핀에서 왼쪽 위로 뻗으므로 거꾸로 새겨 두어야 조립하면 바로 읽힘"""
    return affinity.rotate(SF.text_shape("C", ARM_T_SIZE, L / 2, -ARM_T_SIZE / 2, anchor="middle", stroke=1.4), 180.0, origin=(L / 2, 0.0))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def a_solid_at_max():
    """A(H_MAX 자리): 핀 구멍 둘(바닥이 막힘), 손끝 자리, 글자 A"""
    m = K.prism(a_plan(H_MAX), 0.0, RT)
    for p in a_pins(H_MAX):
        m = m - K.prism(K.fit_hole(*p), Z_A0, RT + 1.0)
    pc = Point(*pad_center(H_MAX))
    m = m + K.prism(pc.buffer(PAD_R, 64), RT - 0.01, RT + PAD_H)
    m = m - K.prism(pc.buffer(PAD_IN, 64), RT + PAD_H - PAD_D, RT + PAD_H + 1.0)
    return m - K.prism(a_text(), RT - 0.8, RT + 1.0)


def a_at(h):
    c0, c = a_center(H_MAX), a_center(h)
    return a_solid_at_max().translate((c[0] - c0[0], c[1] - c0[1], 0.0))


@lru_cache(None)
def b_solid():
    m = K.prism(b_plan(), 0.0, RT)
    m = m - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in (B_HOLE1, B_HOLE2, *B_HOLDS)]), -1.0, RT + 1.0)
    return m - K.prism(b_text(), RT - 0.8, RT + 1.0)


@lru_cache(None)
def arm_local():
    """B 핀이 원점, 바닥 z 0, 두께 AT"""
    m = K.prism(arm_local_plan(), 0.0, AT)
    m = m - K.prism(unary_union([K.turn_hole(0, 0), K.turn_hole(L, 0)]), -1.0, AT + 1.0)
    return m - K.prism(c_text(), AT - 0.8, AT + 1.0)


def arm_at(k, h):
    b = (B1, B2)[k]
    return arm_local().rotate((0.0, 0.0, arm_deg(h))).translate((b[0], b[1], Z_ARM0))


def cyl_sk(p, z0, length):
    return mf.Manifold.cylinder(float(length), K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((p[0], p[1], z0))


def ring_at(p):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, Z_ARM1, Z_RING1)


@lru_cache(None)
def strip_solid(k):
    m = K.prism(strip_plan(k), 0.0, STRIP_T)
    for h in STRIP_HOLES[k]:
        c = K.hole(h)
        m = m + mf.Manifold.cylinder(PIN_L - 0.7, PIN_D / 2, PIN_D / 2, 48).translate((c[0], c[1], -(PIN_L - 0.7)))
        m = m + mf.Manifold.cylinder(0.7, PIN_D / 2 - 0.6, PIN_D / 2, 48).translate((c[0], c[1], -PIN_L))
    return m


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def statics():
    return {"뒤판": board_solid(), "자 B": b_solid(), "꼬치 " + B_HOLE1: cyl_sk(B1, Z_B0, SK_B), "꼬치 " + B_HOLE2: cyl_sk(B2, Z_B0, SK_B),
            **{"꼬치 " + h: cyl_sk(K.hole(h), Z_H0, SK_H) for h in B_HOLDS}, "고리 B1": ring_at(B1), "고리 B2": ring_at(B2)}


def movers(h):
    pa = a_pins(h)
    return {"자 A": a_at(h), "팔 1": arm_at(0, h), "팔 2": arm_at(1, h), "A 꼬치 1": cyl_sk(pa[0], Z_A0, SK_A), "A 꼬치 2": cyl_sk(pa[1], Z_A0, SK_A),
            "고리 A1": ring_at(pa[0]), "고리 A2": ring_at(pa[1])}


# ═════════════════ 셈: 핀 구멍의 헐거움, 손 힘 ═════════════════
def tilt_of_a(h, r1, r2):
    """팔의 핀 사이가 r1, r2 일 때 A 의 핀 줄이 B 의 핀 줄과 이루는 각(도)"""
    t = theta(h)
    a1 = np.array([B1[0] - r1 * math.cos(t), B1[1] + r1 * math.sin(t)])
    # A2: A1 에서 P, B2 에서 r2 인 두 원의 만남 가운데 처음 자리(A1 + (P, 0))에 가까운 것
    d = np.array(B2) - a1
    n = float(np.linalg.norm(d))
    u = d / n
    x = (P ** 2 - r2 ** 2 + n ** 2) / (2 * n)
    y = math.sqrt(max(P ** 2 - x ** 2, 0.0))
    cand = [a1 + x * u + s * y * np.array([-u[1], u[0]]) for s in (1, -1)]
    a2 = min(cand, key=lambda q: float(np.linalg.norm(q - a1 - (P, 0.0))))
    v = a2 - a1
    return math.degrees(math.atan2(v[1], v[0]))


def wobble():
    """(가장 큰 각 도, 그때의 h). 도는 구멍의 헐거움만큼 두 팔의 핀 사이가 서로 반대로 달라질 때"""
    c = K.TURN_D - K.SKEWER_D
    return max((max(abs(tilt_of_a(h, L + s * c, L - s * c)) for s in (1, -1)), float(h)) for h in np.linspace(H_MIN, H_MAX, 36))


def push_model(h, mu, dev, load=1.0, mass=0.060):
    """A 의 손끝 자리를 B 쪽(-y)에서 dev 도 비스듬히 밀 때. 팔 둘은 팔 방향의 힘만 버팀. 돌려줌 (마찰 mu 에서 끝에 짐 load 를 달고 밀어내는 손 힘 N, 잠기기 시작하는 마찰)"""
    t = theta(h)
    mv_ = np.array([-math.sin(t), -math.cos(t)])                       # B 쪽으로 갈 때 A 가 움직이는 방향
    u = np.array([-math.cos(t), math.sin(t)])                          # 팔 방향
    d = np.array([math.sin(math.radians(dev)), -math.cos(math.radians(dev))])
    a1 = np.array(a_pins(h)[0])
    hand = np.array(pad_center(h)) - a1
    cross = lambda a, b: a[0] * b[1] - a[1] * b[0]                     # noqa: E731
    # 손 힘 1 N 마다의 팔 힘: A1 둘레의 모멘트에서 N2, 팔 방향의 합에서 N1
    n2 = -cross(hand, d) / cross(np.array([P, 0.0]), u)
    n1 = -float(d @ u) - n2
    along = float(d @ mv_)
    r = K.SKEWER_D / 2
    drag = 2 * r * (abs(n1) + abs(n2)) / L                             # 팔마다 두 핀에서 도는 마찰(마찰 1 일 때, 움직이는 방향의 힘으로)
    free = along - mu * drag
    need = (load + mu * mass * 9.81) / free if free > 0 else float("inf")
    return need, along / drag


DEVS = (-15.0, 0.0, 15.0)
POSES_H = (H_MIN, *H_STEPS[::-1])


def lock_table():
    return {f"두 자 사이 {h:g} mm, {d:g}도": push_model(h, 0.5, d)[1] for h in POSES_H for d in DEVS}


# ═════════════════ 끼임 ═════════════════
def nip():
    def bodies(e):
        fat = lambda g: g.buffer(e) if e else g                        # noqa: E731
        c = a_center(H_MAX)
        a_loc = affinity.translate(a_plan(H_MAX), -c[0], -c[1])
        out = {"자 A": ("a", fat(a_loc), RT), "자 B": ("fix", fat(b_plan()), RT),
               "팔 1": ("c1", fat(arm_local_plan()), Z_ARM1), "팔 2": ("c2", fat(arm_local_plan()), Z_ARM1),
               "손끝 자리": ("a", fat(Point(PAD_X, 0.0).buffer(PAD_R, 32)), RT + PAD_H)}
        for k in range(4):
            out[f"막대 {k + 1}"] = ("fix", fat(strip_plan(k)), STRIP_T)
        return out

    def fn(h, e):
        deg = arm_deg(h)
        return {"a": (0.0, a_center(h)), "c1": (deg, B1), "c2": (deg, B2)}

    path = X.Path("A 를 밀고 당김", fn, H_MIN, H_MAX, "swing", hand=[("a", (PAD_X, 0.0))], same="핀 자리와 팔 길이는 꼬치 구멍 사이라 윤곽 오차에 안 바뀜")
    g = 0.3
    ends = [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]
    above = "팔은 자와 막대 위(다른 높이)를 지나가 옆으로 맞닿을 면이 없음"
    skip = {frozenset((a, b)): above for a in ("팔 1", "팔 2") for b in ("자 A", "자 B", "손끝 자리", "막대 1", "막대 2", "막대 3", "막대 4")}
    skip[frozenset(("손끝 자리", "자 B"))] = "손끝 자리는 자 B 보다 4 mm 높은 A 의 윗면에 있음"
    for k in range(4):
        skip[frozenset(("손끝 자리", f"막대 {k + 1}"))] = "손끝 자리는 A 의 가운데라 막대에 닿지 않음"
    return X.Pinch(bodies, [path], plays={"a": ends, "c1": ends, "c2": ends}, skip=skip)


@lru_cache(None)
def nip_result():
    p = nip()
    r = p.merge([p.run(0, 1)])
    text = (f"지름 16 {r['F16']:.1f}, 가는 손가락 {r['F10']:.1f} 뉴턴. 두 팔 사이는 가장 좁을 때도 {P * math.sin(theta(H_MIN)) - AW:.1f} mm, "
            f"두 자 사이는 {H_MIN - RW:g} mm 로 지름 10 손가락이 7.5 까지 눌리지 않음. 팔과 자는 높이가 다름")
    return dict(ok=r["ok"], text=text)


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"{SK_B} mm 2개, {SK_A} mm 8개"
GUIDE = dict(
    principle="두 팔 C 의 길이가 같고, 팔 끝을 거는 핀 사이가 자 A 와 자 B 에서 똑같아요. 그래서 네 핀을 이으면 늘 마주 보는 변이 같은 평행사변형이 돼요. "
              "평행사변형은 마주 보는 변이 평행해요. 팔이 아무리 기울어도 자 A 는 붙잡은 자 B 와 평행해요.",
    steps=[
        "지름 5 mm 대나무 꼬치를 25 mm 2개, 15 mm 8개로 잘라요. 자른 끝은 사포로 다듬어요. 뒤판은 바닥판에서 위로 빼서 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요.",
        "자 B 를 뒤판에 올려 구멍 여덟을 맞춰요. 25 mm 꼬치 2개를 M3, U3 구멍에, 15 mm 꼬치 6개를 C2, C4, Q2, Q4, U2, U4 구멍에 꽂아 책상에 닿을 때까지 눌러요.",
        "15 mm 꼬치 2개를 자 A 의 두 구멍에 바닥까지 눌러 꽂아요. 자 A 를 손끝 자리가 오른쪽에 오게 자 B 뒤쪽에 놓아요.",
        "팔 C 두 개를 걸어요. 한쪽 구멍은 A 의 꼬치에, 다른 쪽 구멍은 B 의 꼬치(M3, U3)에 끼워요. 2 mm 멈춤 고리 4개를 꼬치 끝에 밀되, 팔이 잘 돌 만큼만 눌러요.",
        "A 의 먼 쪽 가장자리에 첫째 막대를 대고 C13, S13 구멍에 꽂아요. 이 막대가 처음 선이에요.",
        "A 의 손끝 자리를 살짝 누르며 B 쪽으로 조금 넉넉히 밀어요. 둘째 막대를 C12, S12 구멍에 꽂고, A 를 도로 당겨 막대에 살며시 대요.",
        "같은 방법으로 셋째 막대를 C11, S11 에, 넷째 막대를 C10, S10 구멍에 꽂아요. A 의 가장자리가 네 막대에 차례로 빈틈없이 닿는지 보고, A 가 옆으로도 조금 밀리는 것을 찾아봐요.",
    ],
    ask=["A 를 밀 때 두 팔이 기우는 정도는 서로 같을까요? 팔 하나만 더 길게 만들면 A 는 어떻게 될까요?",
         "A 는 B 쪽으로 곧게만 가지 않고 옆으로도 조금 밀려요. 팔 끝이 무슨 모양을 그리며 움직이기 때문일까요?"],
    simplify=[
        "원본 모형보다 두 배 크게(자의 길이 200 mm, 폭 30 mm) 했어요. 팔은 핀 사이 130 mm 이고, 두 자 위의 핀 사이는 원본의 63 mm 대신 80 mm 예요. 그래야 구멍에 맞고 핀 구멍의 헐거움에 덜 흔들려요.",
        "두 자 가운데 줄 사이는 80 mm 에서 50 mm 까지(팔이 자와 이루는 각은 38도에서 23도)예요. 원본은 33도에서 15도였어요. 팔이 조금 더 서 있어야 흔들림이 작아요.",
        "B 의 핀은 뒤판의 M3, U3 구멍이라 원본의 자리에서 조금 옮겨졌어요. B 가 들리거나 돌지 않게 C2, C4, Q2, Q4, U2, U4 에 꼬치를 여섯 개 더 꽂아요.",
        "종이에 긋는 선 대신 구멍에 꽂는 평행선 막대 넷을 놓아요. 한 번에 A 가 10 mm 씩 B 쪽으로 가요. A 에는 손끝을 올리는 낮은 자리를 더했어요.",
        "팔 구멍은 잘 돌도록 조금 헐거워서, 손끝으로 비틀면 A 가 2도 가까이까지 기울 수 있어요. 늘 같은 방향으로 살며시 밀면 그만큼은 생기지 않아요.",
    ],
    note="자 A 와 B, 팔은 눕힌 채 뽑아요(받침 없이). 팔 두 개는 꼭 같은 파일로 같이 뽑아요(길이가 같아야 해요). 평행선 막대는 핀이 위로 서게 뽑아요. 첫째 막대만 파란색으로 뽑으면 처음 선을 알아보기 쉬워요.",
)


# ═════════════════ 뽑기 ═════════════════
def flat_print(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def strip_print():
    return flat_print(strip_solid(0).rotate((180.0, 0.0, 0.0)))


PARTS = [
    dict(file="325-ruler-a.stl", label="자 A(손끝 자리·핀 구멍 둘)", count=1, make=lambda: flat_print(a_solid_at_max()), pose="눕힌 채 손끝 자리를 위로 뽑아요"),
    dict(file="325-ruler-b.stl", label="자 B(꼬치 구멍 여덟)", count=1, make=lambda: flat_print(b_solid()), pose="눕힌 채 글자가 위로 가게 뽑아요"),
    dict(file="325-arm.stl", label="팔 C(길이가 같은 둘)", count=2, make=lambda: flat_print(arm_local()), pose="눕힌 채 글자가 위로 가게, 둘을 한 판에 같이 뽑아요"),
    dict(file="325-strip.stl", label="평행선 막대(핀 둘)", count=4, make=strip_print, pose="핀이 위로 서게 눕혀 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    holes = [B_HOLE1, B_HOLE2, *B_HOLDS, *[h for p in STRIP_HOLES for h in p]]
    on = all(K.name_of(*K.hole(h)) == h for h in holes)
    ext = [a_plan(h).bounds for h in (H_MIN, *H_STEPS)]
    arms_ext = [arm_plan(k, h).bounds for k in (0, 1) for h in (H_MIN, H_MAX)]
    all_b = [*ext, *arms_ext, b_plan().bounds, *(strip_plan(k).bounds for k in range(4))]
    xa, ya = min(b[0] for b in all_b), min(b[1] for b in all_b)
    xb, yb = max(b[2] for b in all_b), max(b[3] for b in all_b)
    rows.add("자리: 뒤판에 꽂는 것은 모두 구멍 위, 움직이는 범위가 모두 뒤판 안", on and xa >= K.BOARD_X[0] and xb <= K.BOARD_X[1] and ya >= K.BOARD_Y[0] and yb <= K.BOARD_Y[1],
             f"B 꼬치 {B_HOLE1}, {B_HOLE2}, {', '.join(B_HOLDS)}, 막대 핀 " + ", ".join("·".join(p) for p in STRIP_HOLES) + f". 가로 {xa:.1f}~{xb:.1f}, 세로 {ya:.1f}~{yb:.1f} mm")
    # 평행사변형
    worst_len, worst_tilt = 0.0, 0.0
    for h in np.linspace(H_MIN, H_MAX, 36):
        pa = a_pins(h)
        worst_len = max(worst_len, abs(math.dist(pa[0], B1) - L), abs(math.dist(pa[1], B2) - L), abs(math.dist(*pa) - math.dist(B1, B2)))
        worst_tilt = max(worst_tilt, abs(tilt_of_a(h, L, L)))
    rows.add("요점: 마주 보는 변이 같은 평행사변형이라 A 는 늘 B 와 평행", worst_len < 1e-9 and worst_tilt < 1e-6 and math.isclose(math.dist(B1, B2), P),
             f"팔 두 개 {L:g} mm, A 의 핀 사이 {P:g} mm, B 의 핀 사이 {math.dist(B1, B2):g} mm. 36자세에서 길이 어긋남 {worst_len:.2g} mm, A 의 기욺 {worst_tilt:.2g}도")
    dx = [a_center(h)[0] for h in H_STEPS]
    ths = [math.degrees(theta(h)) for h in H_STEPS]
    step = [H_STEPS[i] - H_STEPS[i + 1] for i in range(3)]
    edge = [strip_plan(k).bounds[1] - a_plan(H_STEPS[k]).bounds[3] for k in range(4)]
    rows.add("원본과 맞는 움직임: 세 번 같은 거리로 밀어 평행 자리 넷, 팔이 눕고 A 는 왼쪽으로 조금, 막대 넷이 가장자리에 꼭 맞음",
             max(step) - min(step) < 1e-9 and all(dx[i] > dx[i + 1] for i in range(3)) and all(ths[i] > ths[i + 1] for i in range(3)) and max(abs(e) for e in edge) < 0.05,
             f"한 번에 {step[0]:g} mm, 팔 각 " + ", ".join(f"{t:.1f}" for t in ths) + f"도, A 가 왼쪽으로 모두 {dx[0] - dx[-1]:.1f} mm(원본 15 mm 에 해당). "
             f"원본의 팔 대 핀 사이 {M_L / M_P:.2f}배, 여기 {L / P:.2f}배. 막대와 A 가장자리 틈 " + ", ".join(f"{abs(e):.2f}" for e in edge) + " mm")
    w, wh = wobble()
    rows.add(f"핀 구멍의 헐거움 때문에 A 가 돌 수 있는 각이 {LIM_WOBBLE:g}도 아래(이 번호에서 정한 한도)", w <= LIM_WOBBLE,
             f"도는 구멍 {K.TURN_D:g}, 꼬치 {K.SKEWER_D:g}: 두 팔의 핀 사이가 서로 반대로 {2 * (K.TURN_D - K.SKEWER_D):.1f} mm 달라지는 가장 나쁜 때 {w:.2f}도(두 자 사이 {wh:.0f} mm), 200 mm 자 끝에서 {RL * math.sin(math.radians(w)):.1f} mm. 한쪽으로 고르게 밀면 두 팔이 같이 눌려 0")
    # 겹침
    worst, who, n = 0.0, "", 0
    for k in range(4):
        st = statics()
        st.update({f"막대 {i + 1}": strip_solid(i) for i in range(k + 1)})
        poses = [round(float(v), 3) for v in np.linspace(H_MIN, H_STEPS[k], 9)]
        v, q, m = X.overlap(st, movers, poses)
        n += m
        if v > worst:
            worst, who = v, q
    rows.add("입체 겹침 0(막대를 하나씩 꽂으며 A 를 끝까지 밀고 당길 때)", worst <= X.TOL_V, f"{n}자세 겹침 최대 {worst:.4f} 세제곱 mm{(' (' + who + ')') if worst > 1e-6 else ''}")
    # 팔 받침: 팔 밑면이 두 자 윗면 높이, A 꼬치는 A 속에서만
    rows.add("높이 쌓기: 팔은 두 자 윗면에 얹히고 고리가 위를 막음, A 꼬치는 A 속 바닥에서 2 mm 위(책상에 안 닿음)", Z_ARM0 == RT and Z_A0 >= K.MIN_WALL and Z_B0 == -K.BOARD_T,
             f"자 0~{RT:g}, 팔 {Z_ARM0:g}~{Z_ARM1:g}, 고리 {Z_ARM1:g}~{Z_RING1:g}. A 꼬치 {Z_A0:g}~{Z_RING1:g}(A 속 {RT - Z_A0:g} mm), B 꼬치 {Z_B0:g}~{Z_RING1:g}(뒤 끝이 뒤판 뒷면과 나란함), {', '.join(B_HOLDS)} 꼬치 {Z_H0:g}~{RT:g}")
    pd = min(min(Point(*pad_center(h)).distance(arm_plan(k, h)) - PAD_R for k in (0, 1)) for h in np.linspace(H_MIN, H_MAX, 20))
    ring_gap = min(Point(*p).distance(arm_plan(k, h)) for h in np.linspace(H_MIN, H_MAX, 20) for k, p in ((0, a_pins(h)[1]), (1, a_pins(h)[0]), (0, B2), (1, B1))) - K.RING_OD / 2
    rows.add("손끝 자리와 고리: 손끝 자리 둘레에 팔이 없고, 팔이 다른 팔의 고리를 지나치지 않음", pd >= 8.0 and ring_gap >= 2.0, f"손끝 자리에서 팔까지 {pd:.1f} mm, 다른 팔의 고리까지 {ring_gap:.1f} mm")
    pin_gap = (K.FIT_D - PIN_D) / 2
    rows.add("막대 핀과 뒤판 구멍의 틈(손으로 뺐다 꽂음)", pin_gap >= 0.2 and STRIP_PIN_IN - PIN_D / 2 >= 2.0 and STRIP_W - STRIP_PIN_IN - PIN_D / 2 >= 0.5,
             f"핀 지름 {PIN_D:g}, 구멍 {K.FIT_D:g}, 한쪽 {pin_gap:.3f} mm. 막대끼리 {STRIP_HOLES and K.hole(STRIP_HOLES[0][0])[1] - K.hole(STRIP_HOLES[1][0])[1] - STRIP_W:.1f} mm 떨어짐")
    rows.pinch(nip_result())
    tbl = {"자 A": {m: {f"{d:g}도": max(push_model(h, m, d)[0] for h in POSES_H) for d in DEVS} for m in (0.2, 0.3, 0.5)}}
    rows.add(*X.hand_row(tbl, "손 힘(팔 핀의 마찰, A 밑의 마찰, 1 뉴턴 짐)"))
    rows.add(*X.lock_row({"자 A": lock_table()}))
    # 부러지지 않음
    span = (H_MAX - RW) * L / H_MAX                                    # 두 자 사이에서 팔이 뜬 길이
    z_full = AW * AT ** 3 / 12
    z_hole = max(AW - 2 * X.WALL, 0.0) * max(AT - 2 * X.SKIN, 0.0) ** 3 / 12
    sig_arm = X.HOLD * span / 4 / ((z_full - z_hole) / (AT / 2))
    sig_hole = X.HOLD / ((AW - K.TURN_D) * AT)
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    sig_pin_a = X.HOLD * (AT / 2) / sk_w
    sig_pin_b = X.HOLD * (AT / 2) / sk_w
    sig_strip = (X.HOLD / 2) * (PIN_L / 2) / (math.pi * PIN_D ** 3 / 32)
    rows.stress([("팔을 두 자 사이 가운데에서 눌러 휨", sig_arm, X.LIM_P), ("팔 구멍 둘레 당김", sig_hole, X.LIM_P),
                 ("A 꼬치(팔 가운데 높이에 옆으로)", sig_pin_a, X.LIM_SK), ("B 꼬치", sig_pin_b, X.LIM_SK), ("막대 핀의 뿌리(둘이 나눠)", sig_strip, X.LIM_X)],
                note=f"팔의 뜬 길이 가장 긴 {span:.0f} mm")
    pts = [(*p, z) for p in (B1, B2) for z in (Z_ARM0 + AT / 2,)]
    pull = X.anchor_pull(b_plan(), [B1, B2, *(K.hole(h) for h in B_HOLDS)], {"팔 핀": pts})
    rows.pegs(pull, 2 + len(B_HOLDS))
    path = X.assembly([board_solid()], [("자 B 를 놓음", b_solid(), (0.0, 0.0, 1.0), 20.0)])
    path += X.assembly([board_solid(), b_solid()], [(f"꼬치 {n_}", s, (0.0, 0.0, 1.0), 25.0) for n_, s in ((B_HOLE1, cyl_sk(B1, Z_B0, SK_B)), (B_HOLE2, cyl_sk(B2, Z_B0, SK_B)), *[(h, cyl_sk(K.hole(h), Z_H0, SK_H)) for h in B_HOLDS])])
    pa = a_pins(H_MAX)
    path += X.assembly([board_solid(), b_solid(), cyl_sk(B1, Z_B0, SK_B), cyl_sk(B2, Z_B0, SK_B)],
                       [("A 와 그 꼬치 둘을 놓음", a_at(H_MAX) + cyl_sk(pa[0], Z_A0, SK_A) + cyl_sk(pa[1], Z_A0, SK_A), (0.0, 0.0, 1.0), 20.0),
                        ("팔 1", arm_at(0, H_MAX), (0.0, 0.0, 1.0), 20.0), ("팔 2", arm_at(1, H_MAX), (0.0, 0.0, 1.0), 20.0),
                        *[(f"고리 {i}", ring_at(p), (0.0, 0.0, 1.0), 10.0) for i, p in enumerate((B1, B2, *pa))]])
    for k in range(4):
        path += X.assembly([board_solid(), b_solid(), a_at(H_STEPS[k] - OVER), *(strip_solid(i) for i in range(k))], [(f"막대 {k + 1}", strip_solid(k), (0.0, 0.0, 1.0), 12.0)])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(모두 위에서)", max(v for _, v in path) <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {max(v for _, v in path):.4f} 세제곱 mm")
    # 요점 보임: 원본을 처음 볼 때의 눈 자리(모델의 위가 여기의 z, 모델의 앞이 -y)
    ctr = np.array([(B1[0] + B2[0]) / 2 - 40.0, (B1[1] + a_center(65.0)[1]) / 2, RT])
    eye = tuple(ctr + np.array([0.0, -(2.423 - 0.25), 3.717 - 0.24]) * 100.0)

    def edge_pts(y, x0, x1, z):
        return [(x, y, z) for x in np.linspace(x0, x1, 30)]
    items = {
        "A 의 먼 쪽 가장자리": lambda h: edge_pts(a_center(h)[1] + RW / 2 - 1.0, a_center(h)[0] - RL / 2 + 3, a_center(h)[0] + RL / 2 - 3, RT + 0.05),
        "B 의 먼 쪽 가장자리": lambda h: edge_pts(B1[1] + RW / 2 - 1.0, B_X0 + 3, B_X0 + RL - 3, RT + 0.05),
        "두 팔": lambda h: [(*(np.array(b) + s * np.array([math.cos(math.radians(arm_deg(h))), math.sin(math.radians(arm_deg(h)))])), Z_ARM1 + 0.05) for b in (B1, B2) for s in np.linspace(12, L - 12, 15)],
    }
    got = X.seen(items, lambda h: [a_at(h), b_solid(), arm_at(0, h), arm_at(1, h), strip_solid(0)], [float(v) for v in H_STEPS], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 뒤판 앞으로 40 mm 이내, 멈춤 고리 2 mm 4개", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_B - K.BOARD_T <= 40 and RINGS == {2: 4, 4: 0},
             f"{CUT_TXT}. 가장 긴 것이 앞으로 {SK_B - K.BOARD_T:g} mm")
    cut = [(int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", Tx[0])]
    used = [(int(p), int(q)) for t_ in Tx[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tot = {}
    for p_, q_ in used:
        tot[p_] = tot.get(p_, 0) + q_
    want = {}
    for s in SKEWERS:
        want[s["len"]] = want.get(s["len"], 0) + s["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[p["label"] + " " + p["pose"] for p in PARTS], *[q["use"] for q in SKEWERS]]
    bad = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    names = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not bad and dict(cut) == want == tot and 4 <= len(Tx) <= 7 and names == set(holes)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tot} {names}")
    return rows.rows


# ═════════════════ 그림 ═════════════════
def a_fig(h):
    """순서 그림의 A: 핀 구멍과 손끝 자리의 테를 비워 보이게"""
    pc = Point(*pad_center(h))
    return a_plan(h).difference(unary_union([Point(*p).buffer(3.0, 24) for p in a_pins(h)] + [pc.buffer(PAD_R, 32).difference(pc.buffer(PAD_R - 1.5, 32))]))


def draw_top(f, h, strips=4, faded=None):
    """위에서 본 모습. faded: 처음 자리(회색 선)로도 그릴 h"""
    for k in range(strips):
        f.printed(strip_plan(k), 0.95)
    f.printed(b_plan(), 0.9)
    if faded is not None:
        f.path(a_plan(faded), "none", "#94a3b8", 1.4)
        for k in (0, 1):
            f.path(arm_plan(k, faded), "none", "#94a3b8", 1.0)
    f.printed(a_plan(h), 0.9)
    f.path(Point(*pad_center(h)).buffer(PAD_R, 32), "#fde68a", "#b45309", 1.0)
    for k in (0, 1):
        f.path(arm_plan(k, h), "#fbbf24", "#92400e", 1.2)


def draw_assembly():
    f = K.Fig(1180, 930)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(A 를 세 번 민 뒤)", "h", "start", px=True)
    f.at(590, 830, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    h = H_STEPS[-1]
    draw_top(f, h, faded=H_MAX)
    for p in (B_HOLE1, B_HOLE2, *B_HOLDS):
        x, y = K.hole(p)
        f.skewer_end(x, y, name="")
        f.text(x, B1[1] - 24.0 if p[1:] != "4" else B1[1] + 18.0, p, "hn")
    for q in a_pins(h):
        f.skewer_end(q[0], q[1], name="")
    for p in STRIP_HOLES:
        for n_ in p:
            x, y = K.hole(n_)
            f.path(Point(x, y).buffer(PIN_D / 2, 16), "#475569", "none", 0)
        f.text(K.hole(p[0])[0] - 16.0, K.hole(p[0])[1] - 1.2, p[0], "hn")
        f.text(K.hole(p[1])[0] + 16.0, K.hole(p[1])[1] - 1.2, p[1], "hn")
    ac = a_center(h)
    f.text(ac[0] + 20.0, ac[1] - 4.0, "A", "t")
    f.text(-35.0, B1[1] - 4.0, "B", "t")
    f.label(ac[0] + 80, ac[1] - 6, 70, 178, "자 A(밀어요)", "start", "s")
    f.label(75, B1[1] - 8, 60, -4, "자 B(꼬치로 붙들어요)", "start", "s")
    f.label(*pad_center(h), 10, 178, "손끝 자리", "start", "s")
    am = (B1[0] - 55.0 * math.cos(theta(h)), B1[1] + 55.0 * math.sin(theta(h)))
    f.label(am[0], am[1], -110, -4, "팔 C 두 개(길이 같음)", "start", "s")
    f.label(-40, strip_plan(0).bounds[3] - 3, -110, 178, "평행선 막대 1~4", "start", "s")
    f.text(0, -16, "회색 선 = A 와 팔의 처음 자리. A 는 막대 1, 2, 3, 4 자리에서 늘 B 와 평행해요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 800)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def show(plan, cx, cy, s, title, dims, holes=(), extra=()):
        b = plan.bounds
        mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - (b[3] - b[1]) / 2 * s - 46, title, "t", "middle", px=True)
        f.printed(affinity.translate(plan, -mx, -my), 1.0)
        for q, fill in extra:
            f.path(affinity.translate(q, -mx, -my), fill, "none", 0)
        for x, y, d in holes:
            f.path(Point(x - mx, y - my).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)
        for x0, y0, x1, y1, t, off in dims:
            f.dimension(x0 - mx, y0 - my, x1 - mx, y1 - my, t, off)

    c = a_center(H_MAX)
    ab = a_plan(H_MAX).bounds
    pa = a_pins(H_MAX)
    show(a_plan(H_MAX), 300, 150, 2.4, f"자 A(두께 {RT:g}, 핀 구멍은 밑이 막혀 깊이 {RT - Z_A0:g})",
         [(ab[0], ab[1] - 5, ab[2], ab[1] - 5, f"{RL:g}", (0, 14)), (pa[0][0], ab[3] + 5, pa[1][0], ab[3] + 5, f"{P:g}", (0, -8)), (ab[0] - 5, ab[1], ab[0] - 5, ab[3], f"{RW:g}", (-12, 0))],
         holes=[(*p, K.FIT_D) for p in pa], extra=[(Point(*pad_center(H_MAX)).buffer(PAD_R, 32), "#fde68a"), (a_text(), "#334155")])
    bb = b_plan().bounds
    show(b_plan(), 880, 150, 2.4, f"자 B(두께 {RT:g}, 꼬치 구멍 여덟)",
         [(bb[0], bb[1] - 5, bb[2], bb[1] - 5, f"{RL:g}", (0, 14)), (B1[0], bb[3] + 5, B2[0], bb[3] + 5, f"{P:g}", (0, -8))],
         holes=[(*p, K.FIT_D) for p in (B1, B2, *(K.hole(h) for h in B_HOLDS))], extra=[(b_text(), "#334155")])
    ap_ = arm_local_plan()
    show(ap_, 380, 360, 3.4, f"팔 C 2개(두께 {AT:g}, 폭 {AW:g}, 도는 구멍 {K.TURN_D:g})",
         [(0, -AW / 2 - 4, L, -AW / 2 - 4, f"{L:g}", (0, 14))], holes=[(0, 0, K.TURN_D), (L, 0, K.TURN_D)], extra=[(affinity.rotate(c_text(), 180.0, origin=(L / 2, 0.0)), "#334155")])
    s0 = strip_plan(0).bounds
    show(strip_plan(0), 380, 500, 3.4, f"평행선 막대 4개(두께 {STRIP_T:g}, 핀 지름 {PIN_D:g}, 핀 길이 {PIN_L:g})",
         [(s0[0], s0[1] - 4, s0[2], s0[1] - 4, f"{s0[2] - s0[0]:.0f}(핀 사이 {K.hole(STRIP_HOLES[0][1])[0] - K.hole(STRIP_HOLES[0][0])[0]:.0f})", (0, 14))],
         extra=[(Point(*K.hole(h)).buffer(PIN_D / 2, 24), "#475569") for h in STRIP_HOLES[0]])
    f.at(940, 500, 6.0)
    f.text(940, 330, "핀 둘레를 옆에서 본 모습", "t", "middle", px=True)
    for x0, tag, blind in ((-20.0, "A 의 핀", True), (20.0, "B 의 핀", False)):
        f.path(box(x0 - 12, 0, x0 + 12, RT), "#fde68a", "#b45309", 1.0)
        if not blind:
            f.path(box(x0 - 12, -K.BOARD_T, x0 + 12, 0), "#e8d3b0", "#9a7b4f", 1.0)
        f.path(box(x0 - 7, Z_ARM0, x0 + 7, Z_ARM1), "#fbbf24", "#92400e", 1.0)
        f.path(box(x0 - K.RING_OD / 2, Z_ARM1, x0 + K.RING_OD / 2, Z_RING1), "#5eead4", "#0f766e", 1.0)
        z0 = Z_A0 if blind else Z_B0
        f.skewer_side(x0, z0, Z_RING1)
        f.text(x0, Z_RING1 + 3, f"{tag}(꼬치 {SK_A if blind else SK_B})", "s")
    f.text(0, -K.BOARD_T - 7, "아래부터: 뒤판, 자, 팔, 2 mm 고리", "s")
    K.notes(f, 650, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    s = [strip_plan(k) for k in range(4)]
    h0, h1, h2, h3 = H_STEPS
    a0 = a_fig(H_MAX)
    arms = lambda h: [arm_plan(0, h), arm_plan(1, h)]                  # noqa: E731
    push = lambda h: (a_center(h)[0] + 55, a_center(h)[1] + 32, a_center(h)[0] + 45, a_center(h)[1] + 8)      # noqa: E731
    pins_txt = lambda h: [(p[0], p[1] - 14, "A 꼬치") for p in a_pins(h)]      # noqa: E731
    steps = [
        dict(cap=Tx[0], text=[(0, 95, "25 mm 2개, 15 mm 8개"), (0, 80, "뒤판을 눕혀요")]),
        dict(cap=Tx[1], new=[b_plan()], sk=[B_HOLE1, B_HOLE2, *B_HOLDS]),
        dict(cap=Tx[2], old=[b_plan()], sk_old=[B_HOLE1, B_HOLE2, *B_HOLDS], new=[a0], text=pins_txt(H_MAX)),
        dict(cap=Tx[3], old=[b_plan(), a0], new=arms(H_MAX), sk_old=[B_HOLE1, B_HOLE2, *B_HOLDS]),
        dict(cap=Tx[4], old=[b_plan(), a0, *arms(H_MAX)], sk_old=[B_HOLE1, B_HOLE2, *B_HOLDS], new=[s[0]], text=[(0, 160, "C13, S13")]),
        dict(cap=Tx[5], old=[b_plan(), a_fig(h1), *arms(h1), s[0]], sk_old=[B_HOLE1, B_HOLE2, *B_HOLDS], new=[s[1]], arrows=[push(h1)], text=[(0, 160, "C12, S12")]),
        dict(cap=Tx[6], old=[b_plan(), a_fig(h3), *arms(h3), s[0], s[1]], sk_old=[B_HOLE1, B_HOLE2, *B_HOLDS], new=[s[2], s[3]], arrows=[push(h3)], text=[(0, 160, "C11, S11 과 C10, S10")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    pr = lambda f_, m: dict(kind="print", file=f"325-{f_}.stl", solid=m)          # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)            # noqa: E731
    rg = lambda p: dict(kind="ring", t=2, solid=ring_at(p))                       # noqa: E731
    h3 = H_STEPS[-1]                                                # A 와 팔은 세 번 민 뒤의 자리에 그려 막대 넷이 모두 보이게
    pa = a_pins(h3)
    moved = " 그림의 A 는 세 번 민 뒤의 자리예요."
    return dict(turn=0, view=dict(az=-10, el=18, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("ruler-b", b_solid()), sk(SK_B, B_HOLE1, cyl_sk(B1, Z_B0, SK_B)), sk(SK_B, B_HOLE2, cyl_sk(B2, Z_B0, SK_B)), *[sk(SK_H, h, cyl_sk(K.hole(h), Z_H0, SK_H)) for h in B_HOLDS]]),
        dict(text=Tx[2] + moved, add=[pr("ruler-a", a_at(h3)), dict(kind="skewer", len=SK_A, solid=cyl_sk(pa[0], Z_A0, SK_A)), dict(kind="skewer", len=SK_A, solid=cyl_sk(pa[1], Z_A0, SK_A))]),
        dict(text=Tx[3], add=[pr("arm", arm_at(0, h3)), pr("arm", arm_at(1, h3)), rg(B1), rg(B2), rg(pa[0]), rg(pa[1])]),
        dict(text=Tx[4] + moved, add=[pr("strip", strip_solid(0))]),
        dict(text=Tx[5] + moved, add=[pr("strip", strip_solid(1))]),
        dict(text=Tx[6] + moved, add=[pr("strip", strip_solid(2)), pr("strip", strip_solid(3))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
