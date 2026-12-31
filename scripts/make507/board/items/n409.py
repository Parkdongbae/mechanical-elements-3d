# 409 비례 컴퍼스 — 출력만으로 만들기
# 곧은 두 다리가 한 축(눈금판의 둥근 기둥)에서 X 로 엇갈린다. 축에서 짧은 끝까지와 긴 끝까지의 길이 비가 곧 벌어진 폭의 비다.
# 다리 A 는 비마다 하나씩 둘(큰 구멍 하나): 점 두 개(짧은 끝에서 60, 비 2), 점 하나(90, 비 1). 다리 B 는 구멍이 둘인 하나를 옮겨 끼운다(원본의 미끄럼 축 나사 대신).
# 다리 A 에 안 쓰는 큰 구멍(13.6)이 있으면 가는 손가락(지름 10)이 들어가 다리 B 에 잘려(42.8 뉴턴) 다리를 둘로 나눴다. 다리 B 의 안 쓰는 구멍은 위에서 5.6 이라 손가락이 못 든다.
# 눈금판의 가로 홈(축 줄에서 10, 15, 20, 30 mm = 벌어진 폭 20, 30, 40, 60)에 뾰족한 끝을 맞춰 읽는다.
# 위 다리(B)는 뜬 채라, 바깥 옆에 눈금판까지 내려오는 받침 발 둘을 붙였다. 다 오므리면 발이 아래 다리에 닿아 멈추고, 벌리는 끝은 눈금판의 두 기둥이 막는다.
# 원본: src/mm507/models/m409.ts, 설계표 docs/mm507-sheets/409.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0). a, b = 다리 A, B 가 가운데 줄에서 돈 각(A 는 반시계, B 는 시계). 벌어진 각 = a + b.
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

NO = 409
NAME = "비례 컴퍼스"
MODEL = "m409"

# ═════════════════ 크기와 자리 ═════════════════
LEG = 180.0                                           # 다리의 두 끝 사이
W, T = 22.0, 7.0                                      # 다리 폭, 두께
TAPER, TIP = 12.0, 0.75                               # 뾰족한 끝의 길이, 끝의 반 폭
HOLE_S = {2: 60.0, 1: 90.0}                           # 비 → 짧은 끝에서 축 구멍까지
DOTS = {2: (43.5, 49.0), 1: (103.0,)}                 # 비 표시 점(60 옆에 둘, 90 옆에 하나)
DOT_D = 3.0
PV = (-20.0, 90.0)                                    # 축(I8)
PT = 5.0                                              # 눈금판 두께
ZA0 = PT + 0.3
ZA1 = ZA0 + T
ZB0 = ZA1 + 0.3
ZB1 = ZB0 + T
Z_RING1 = ZB1 + 2.0
BOSS_D, BOSS_TOP = 13.0, ZB0 + 3.5                    # 눈금판의 축 기둥(두 다리가 이 둘레를 돎)
BORE_D = 13.6                                         # 다리의 큰 구멍
BORE_Z1 = BOSS_TOP + 0.3                              # 다리 B 밑면에서 판 둥근 홈의 천장
POST_D = 13.0
POST_AT = (55.5, 34.6)                                # 벌림 멈춤 기둥(눈금판 한 몸이라 구멍 자리와 무관): 축에서 오른쪽, 위아래. 다리가 닿는 곳이 축에서 63 mm
FOOT_S = ((13.0, 25.0), (162.0, 174.0))               # 받침 발이 있는 길이 구간(짧은 쪽은 다리의 왼편, 긴 쪽은 오른편)
FOOT_V = (W / 2 + 0.3, W / 2 + 6.0)                   # 다리 가운데 줄에서 발의 안쪽, 바깥 면
PLATE = (-114.0, 22.0, 115.0, 158.0)
HOLDS = ("A2", "A14", "E2", "E14", "K2", "K14", "P2", "P14", "T2", "T14")
PIV = "I8"
POSTS = ("가까운 쪽", "먼 쪽")
MARKS = {20: 10.0, 30: 15.0, 40: 20.0, 60: 30.0}      # 눈금: 벌어진 폭 → 축 줄에서의 거리

SK_P, SK_H = 30, 15
Z_P = (-K.BOARD_T, -K.BOARD_T + SK_P)
Z_H = (-K.BOARD_T, -K.BOARD_T + SK_H)

RINGS = {2: 1}
BUY = []
SKEWERS = [dict(len=SK_P, count=1, use="두 다리가 도는 축", at=[PIV]),
           dict(len=SK_H, count=len(HOLDS), use="눈금판 붙들기", at=list(HOLDS))]


def h_max():
    """다리가 벌림 멈춤 기둥에 닿는 각(도)"""
    dx, dy = POST_AT
    r, ph = math.hypot(dx, dy), math.atan2(dx, dy)
    return math.degrees(math.acos((W / 2 + POST_D / 2) / r) - ph)


H = h_max()                                           # 다리 하나가 가운데 줄에서 벌어지는 가장 큰 각
TH_MAX = 2 * H


def theta_of(width, b):
    """축에서 끝까지 b 인 쪽의 벌어진 폭이 width 일 때 벌어진 각(도)"""
    return 2 * math.degrees(math.asin(width / 2 / b))


def tip(leg, end, ratio, h):
    """leg 'A'/'B', end 'short'/'long', 벌어진 각의 반 h 일 때 뾰족한 끝의 자리"""
    b = HOLE_S[ratio]
    u = -b if end == "short" else LEG - b
    a = math.radians(h if leg == "A" else -h)
    return (PV[0] + u * math.cos(a), PV[1] + u * math.sin(a))


# ═════════════════ 평면 윤곽(다리의 제 좌표: s = 짧은 끝에서 길이 쪽, v = 옆) ═════════════════
def leg_plan():
    h = W / 2
    return Polygon([(0, -TIP), (TAPER, -h), (LEG - TAPER, -h), (LEG, -TIP), (LEG, TIP), (LEG - TAPER, h), (TAPER, h), (0, TIP)])


def ear_plans():
    """(짧은 쪽, 긴 쪽) 받침 발의 자국. 다리 B 의 바깥쪽: 짧은 쪽은 +v, 긴 쪽은 -v"""
    (a0, a1), (b0, b1) = FOOT_S
    return (box(a0, FOOT_V[0], a1, FOOT_V[1]), box(b0, -FOOT_V[1], b1, -FOOT_V[0]))


def ear_tops():
    (a0, a1), (b0, b1) = FOOT_S
    return (box(a0, W / 2 - 2.0, a1, FOOT_V[1]), box(b0, -FOOT_V[1], b1, -(W / 2 - 2.0)))


def legb_plan():
    return unary_union([leg_plan(), *ear_tops()])


def dots_plan(ratios=(2, 1)):
    return unary_union([Point(s, 0.0).buffer(DOT_D / 2, 32) for r in ratios for s in DOTS[r]])


def shaft_holes(d):
    return unary_union([Point(s, 0.0).buffer(d / 2, 64) for s in HOLE_S.values()])


def placed(g, ratio, deg):
    """제 좌표의 윤곽을 비 ratio 구멍을 축에 끼우고 deg 도 돌려 놓은 것"""
    return affinity.translate(affinity.rotate(affinity.translate(g, -HOLE_S[ratio], 0.0), deg, origin=(0, 0)), *PV)


def plate_plan():
    return box(*PLATE).buffer(-4.0).buffer(4.0, 16)


def lines_plan():
    out = []
    for d in MARKS.values():
        out += [box(PLATE[0] + 2.2, PV[1] + s * d - 0.4, 100.0, PV[1] + s * d + 0.4) for s in (-1, 1)]
    return unary_union(out)


NUM_X, NUM_H = 107.55, 5.4
NUM_DX = 3.26                                         # 두 숫자 가운데 사이의 반(숫자 사이 살 2 mm 넘게)


def numbers_plan():
    """오른쪽 끝의 숫자: 20, 40 은 먼 쪽 줄, 30, 60 은 가까운 쪽 줄"""
    out = []
    for w, d in MARKS.items():
        y = PV[1] + (1 if w in (20, 40) else -1) * d - NUM_H / 2
        out += [SF.text_shape(c, NUM_H, NUM_X + dx, y, anchor="middle", stroke=0.75) for c, dx in zip(str(w), (-NUM_DX, NUM_DX))]
    return unary_union(out)


def post_centres():
    return [(PV[0] + POST_AT[0], PV[1] + s * POST_AT[1]) for s in (-1, 1)]


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 64).translate((x, y, z0))


@lru_cache(None)
def plate_solid():
    m = K.prism(plate_plan(), 0.0, PT)
    m = m + cyl(BOSS_D, PT - 0.5, BOSS_TOP, *PV)
    for p in post_centres():
        m = m + cyl(POST_D, PT - 0.5, ZB1, *p)
    m = m - K.prism(unary_union([K.fit_hole(*PV), *[K.fit_hole(*K.hole(h)) for h in HOLDS]]), -1.0, BOSS_TOP + 1.0)
    return m - K.prism(unary_union([lines_plan(), numbers_plan()]).difference(unary_union([Point(*p).buffer(POST_D / 2 + 2.4) for p in (PV, *post_centres())])), PT - 0.8, PT + 0.01)


def lega_holes(ratio):
    return unary_union([Point(HOLE_S[ratio], 0.0).buffer(BORE_D / 2, 64), dots_plan((ratio,))])


@lru_cache(None)
def lega_local(ratio):
    """비 ratio 의 다리 A(제 좌표, z 0~T): 큰 구멍 하나"""
    return K.prism(leg_plan(), 0.0, T) - K.prism(lega_holes(ratio), -1.0, T + 1.0)


@lru_cache(None)
def legb_local():
    """제 좌표, z 0 = 윗층의 밑면. 발은 z 가 0 아래"""
    m = K.prism(legb_plan(), 0.0, T)
    for e in ear_plans():
        m = m + K.prism(e, -(ZB0 - ZA0), 0.3)
    m = m - K.prism(unary_union([shaft_holes(K.TURN_D), dots_plan()]), -10.0, T + 1.0)
    return m - K.prism(shaft_holes(BORE_D), -10.0, BORE_Z1 - ZB0)


def put(m, ratio, deg, z):
    return m.translate((-HOLE_S[ratio], 0.0, 0.0)).rotate((0.0, 0.0, deg)).translate((PV[0], PV[1], z))


def lega(ratio, a):
    return put(lega_local(ratio), ratio, a, ZA0)


def legb(ratio, b):
    return put(legb_local(), ratio, -b, ZB0)


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring():
    g = Point(*PV).buffer(K.RING_OD / 2, 64).difference(Point(*PV).buffer(K.RING_D / 2, 64))
    return K.prism(g, ZB1, Z_RING1)


def fixed_sticks():
    return {**{f"꼬치 {h}": stick(K.hole(h), *Z_H) for h in HOLDS}, "축 꼬치": stick(PV, *Z_P)}


def statics():
    return {"뒤판": board_solid(), "눈금판": plate_solid(), **fixed_sticks(), "고리": ring()}


def movers(q):
    ratio, a, b = q
    return {"다리 A": lega(ratio, a), "다리 B": legb(ratio, b)}


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(ratio):
    def fn(e):
        fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
        disc = lambda p, d: fat(Point(*p).buffer(d / 2, 32))                         # noqa: E731
        loc = lambda g: fat(affinity.translate(g, -HOLE_S[ratio], 0.0))              # noqa: E731
        out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
               "눈금판": ("fix", fat(plate_plan()), PT),
               "다리 A": ("a", loc(leg_plan()), ZA1), "다리 B": ("b", loc(unary_union([legb_plan(), *ear_plans()])), ZB1),
               "축 기둥": ("fix", disc(PV, BOSS_D), BOSS_TOP), "고리": ("fix", disc(PV, K.RING_OD), Z_P[1])}
        for h, p in zip(POSTS, post_centres()):
            out[f"멈춤 기둥 {h}"] = ("fix", disc(p, POST_D), ZB1)
        for h in HOLDS:
            out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_H[1])
        return out
    return fn


def pose(a, b):
    return {"a": (a, PV), "b": (-b, PV)}


SAME = "축 자리와 다리 각은 윤곽 오차에 안 바뀜(멈춤 각은 0.3 mm 오차에 1도 안팎 달라지나 넓은 쪽으로 셈)"
KINDS = ("both", "a", "b")                           # 한 다리만 움직이는 길이 두 각의 모든 자리를 지남(둘을 같은 쪽으로 돌리는 것도 그 자리들 안)
TXT = {"both": "두 다리를 함께 벌리고 오므리기", "a": "다리 B 를 잡아 두고 다리 A 만 움직이기", "b": "다리 A 를 잡아 두고 다리 B 만 움직이기"}


def paths(kind):
    if kind == "both":
        return X.Path(TXT[kind], lambda h, e: pose(h, h), 0.0, H, "swing", same=SAME)
    if kind == "a":                                    # s = 잡아 둔 다리 B 의 각
        return X.Path(TXT[kind], lambda a, e, s: pose(a, s), lambda e, s: -s, lambda e, s: H, "swing", hold=(-H + 0.5, H, 3, "B 의 각"), same=SAME)
    return X.Path(TXT[kind], lambda b, e, s: pose(s, b), lambda e, s: -s, lambda e, s: H, "swing", hold=(-H + 0.5, H, 3, "A 의 각"), same=SAME)


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"a": ends((BORE_D - BOSS_D) / 2), "b": ends((BORE_D - BOSS_D) / 2)}


def pinch_skip():
    return {frozenset((leg, o)): "제 축에 끼운 기둥과 고리(구멍 속이라 손가락이 들 자리가 없음)" for leg in ("다리 A", "다리 B") for o in ("축 기둥", "고리")}


def pinch_solids(ratio, kind):
    def fn(path, t, e):
        m = re.search(r"\(.* (-?[\d.]+)\)$", path)
        s = float(m.group(1)) if m else 0.0
        a, b = {"both": (t, t), "a": (t, s), "b": (s, t)}[kind]
        return [*statics().values(), *movers((ratio, a, b)).values()]
    return fn


@lru_cache(None)
def nip(ratio, kind):
    return X.Pinch(pinch_bodies(ratio), [paths(kind)], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids(ratio, kind)))


# ═════════════════ 손 힘 ═════════════════
def hand_model(r_hand, mu, dev, load=1.0, mass=0.030, r_com=40.0):
    """다리 끝(축에서 r_hand)을 dev 도 비스듬히 밈. 끝에 1 N 짐, 눈금판에 끌리는 마찰, 축 기둥의 마찰. (손 힘 N, 잠기기 시작하는 마찰)"""
    c = math.cos(math.radians(dev))
    rb = BORE_D / 2
    drag = mu * mass * 9.81 * r_com
    free = r_hand * c - mu * rb
    need = (load * r_hand + drag + mu * (load + mass * 9.81) * rb) / free
    return need, r_hand * c / rb


def hand_table():
    out = {}
    for leg in ("다리 A", "다리 B"):
        out[leg] = {mu: {f"비 {r} {'짧은' if u < 0 else '긴'} 끝 {d:g}도": hand_model(HOLE_S[r] if u < 0 else LEG - HOLE_S[r], mu, d)[0] for r in (1, 2) for u in (-1, 1) for d in (-15.0, 0.0, 15.0)} for mu in (0.2, 0.3, 0.5)}
    return out


def lock_table():
    return {leg: {f"비 {r} {'짧은' if u < 0 else '긴'} 끝 15도": min(2.0, hand_model(HOLE_S[r] if u < 0 else LEG - HOLE_S[r], 0.5, 15.0)[1]) for r in (1, 2) for u in (-1, 1)} for leg in ("다리 A", "다리 B")}


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"30 mm 1개, 15 mm {len(HOLDS)}개"
GUIDE = dict(
    principle="두 다리는 곧고 한 축에서 X 모양으로 엇갈려요. 축을 사이에 두고 양쪽에 같은 모양의 세모가 생기는데, 크기만 달라요. "
              "그래서 축에서 긴 끝까지가 짧은 끝까지의 2배면, 긴 끝이 벌어진 폭도 짧은 끝의 2배예요. 축에서 두 끝까지가 같으면 폭도 같아요.",
    steps=[
        f"이 기계는 눕힌 뒤판에서 써요. 지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 자른 끝을 사포로 다듬고, 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        f"눕힌 뒤판에 눈금판을 올려 구멍을 맞춰요. 15 mm 꼬치 {len(HOLDS)}개를 {', '.join(HOLDS)} 구멍에 꽂고, 30 mm 꼬치 1개를 둥근 축 기둥 속 {PIV} 구멍에 꽂아 끝까지 눌러요.",
        "발이 없는 다리 A 가운데 점 두 개인 것을 골라, 큰 구멍을 축 기둥에 끼워요. 점 두 개가 있는 끝(짧은 쪽)이 왼쪽, 점 하나가 있는 끝(긴 쪽)이 오른쪽이에요.",
        "다리 B(발이 있는 것)를 발이 아래로 가게, 점 두 개 옆 구멍을 축 기둥에 끼워, 이번에도 점 두 개 끝이 왼쪽에 오게 X 모양으로 엇갈리게 놓아요. 2 mm 멈춤 고리 1개를 축 꼬치 끝에 다리가 잘 돌 만큼만 눌러요.",
        "눈금 줄은 가운데 축에서 가까운 것부터 20, 30, 40, 60 이고 위아래가 짝이에요. 왼쪽 짧은 끝 두 개를 20 짝에 맞춰요. 긴 끝은 어느 짝에 왔나요? 30 짝에 맞추고 또 읽어 봐요.",
        "고리를 빼고 두 다리를 들어, 점 하나 다리 A 로 바꿔 끼우고 다리 B 는 점 하나 옆 구멍으로 옮겨요. 고리를 다시 눌러요. 짧은 끝을 30 짝에 맞추면 긴 끝은 어디에 올까요?",
    ],
    ask=["축에서 긴 끝까지를 짧은 끝까지의 3배로 만들면, 짧은 끝이 20 mm 벌어질 때 긴 끝은 몇 mm 벌어질까요?",
         "그림을 2배로 크게 베끼려면 어느 쪽 끝으로 재고 어느 쪽 끝으로 옮겨야 할까요? 절반으로 줄이려면요?"],
    simplify=[
        "원본은 다리의 긴 홈에서 축 나사를 옮겨 비를 아무 값이나 정해요. 여기서는 다리 A 두 개 가운데 하나를 고르고 다리 B 의 구멍을 옮겨, 2배와 1배 두 가지만 만들어요. 다리 A 에 안 쓰는 큰 구멍이 있으면 손가락이 끼일 수 있어 둘로 나눴어요.",
        "원본의 눈금은 다리에 있지만, 여기서는 눈금판의 줄로 벌어진 폭을 바로 읽어요. 점의 수는 비를 고르는 표시예요(두 개는 2배, 하나는 1배).",
        "원본에 없는 받침 발을 다리 B 옆에 붙였어요. 뜬 다리를 눌러도 부러지지 않고, 다 오므리면 발이 다리 A 에 닿아 멈춰요. 눈금판의 둥근 기둥 두 개는 너무 벌어지지 않게 막아요.",
        "원본의 물결 장식은 빼고, 끝이 뾰족한 곧은 다리로 만들었어요.",
    ],
    note="눈금판과 다리 A 두 개는 눕힌 채 뽑고, 다리 B 는 뒤집어 발이 위로 서게 뽑아요. 다리가 뻑뻑하면 큰 구멍을 사포로 조금 넓혀요. 고리를 빼고 낄 때는 눈금판을 손으로 누르고 고리만 당겨요.",
)


# ═════════════════ 부품 ═════════════════
def flat_print(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="409-plate.stl", label="눈금판(축 기둥과 멈춤 기둥 한 몸)", count=1, make=lambda: flat_print(plate_solid()), pose="눕힌 채 기둥이 위로 서게 뽑아요"),
    dict(file="409-leg-a2.stl", label="다리 A 점 두 개(아래, 2배)", count=1, make=lambda: flat_print(lega_local(2)), pose="눕힌 채 뽑아요"),
    dict(file="409-leg-a1.stl", label="다리 A 점 하나(아래, 1배)", count=1, make=lambda: flat_print(lega_local(1)), pose="눕힌 채 뽑아요"),
    dict(file="409-leg-b.stl", label="다리 B(위, 받침 발 한 몸)", count=1, make=lambda: flat_print(legb_local().rotate((180.0, 0.0, 0.0))), pose="뒤집어 발이 위로 서게 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def seg_w(bore):
    """다리의 판 안 굽힘 단면 계수(구멍 지름 bore 를 뺀 가운데 단면) mm3"""
    return T * (W ** 3 - bore ** 3) / (6 * W)


def post_reach():
    """멈춤 기둥이 다리에 닿는 자리의 축에서의 거리"""
    h = math.radians(H)
    return POST_AT[0] * math.cos(h) + POST_AT[1] * math.sin(h)


def leg_b_press(force=X.HOLD, gap=BORE_Z1 - BOSS_TOP):
    """다리 B 를 위에서 누를 때 층과 나란한 굽힘의 가장 큰 응력(MPa, 자리 글). 두 받침 발(가운데)은 눈금판에 닿은 받침, 축 기둥은 gap 만큼 처진 뒤 받침.
    누르는 자리를 길이 전체 0.5 mm 마다, 단면은 구멍(둥근 홈) 자리를 빼서 봄. 아래 다리 A 가 받쳐 주는 것은 치지 않음"""
    s1, s2 = sum(FOOT_S[0]) / 2, sum(FOOT_S[1]) / 2
    z = BORE_Z1 - ZB0
    holed = box(-W / 2, 0.0, W / 2, T).difference(box(-BORE_D / 2, 0.0, BORE_D / 2, z))
    w_hole, w_full = X.zmod_axis(holed), W * T ** 2 / 6
    ei = 3500.0 * W * T ** 3 / 12
    L_ = s2 - s1

    def defl(a, x):
        """두 발 위의 막대, a 를 1 N 으로 누를 때 x 의 처짐(a, x 는 발 사이)"""
        u, v = a - s1, x - s1
        u, v = (u, v) if v <= u else (L_ - u, L_ - v)
        b_ = L_ - u
        return b_ * v * (L_ ** 2 - b_ ** 2 - v ** 2) / (6 * L_ * ei)
    out = (0.0, "")
    for pv in HOLE_S.values():
        for a in np.arange(s1, s2 + 0.01, 0.5):
            rb = max(0.0, (force * defl(float(a), pv) - gap) / defl(pv, pv))
            for x in np.arange(s1, s2 + 0.01, 0.5):
                m = 0.0
                for f, at in ((force, float(a)), (-rb, pv)):
                    u = at - s1
                    m += f * (min(u, x - s1) * (L_ - max(u, x - s1))) / L_
                wz = w_hole if min(abs(x - h) for h in HOLE_S.values()) <= BORE_D / 2 else w_full
                sig = abs(float(m)) / wz
                if sig > out[0]:
                    out = (sig, f"축 {pv:g}, 누른 곳 {a:.0f}, 단면 {x:.0f} mm")
    return out


def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [PIV, *HOLDS]
    on = (all(K.name_of(*K.hole(h)) == h for h in hole_names) and K.hole(PIV) == PV)
    inn = min(plate_plan().exterior.distance(Point(*K.hole(h))) for h in hole_names) - K.FIT_D / 2
    allb = [plate_plan().bounds] + [placed(g, r, d).bounds for r in (1, 2) for h in np.linspace(0, H, 9) for g, d in ((leg_plan(), h), (unary_union([legb_plan(), *ear_plans()]), -h))]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BOARD_Y[0] and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    on_plate = ext[0] >= PLATE[0] and ext[2] <= PLATE[2] and ext[1] >= PLATE[1] and ext[3] <= PLATE[3]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 움직이는 것 모두 눈금판과 뒤판 안", on and inn >= K.MIN_WALL and inside and on_plate,
             f"구멍 {', '.join(hole_names)}. 눈금판 둘레 살 {inn:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    worst, seen_w = 0.0, []
    for r in (1, 2):
        for h in np.linspace(0.5, H, 24):
            h = float(h)
            short = math.dist(tip("A", "short", r, h), tip("B", "short", r, h))
            long = math.dist(tip("A", "long", r, h), tip("B", "long", r, h))
            worst = max(worst, abs(long / short - (LEG - HOLE_S[r]) / HOLE_S[r]))
    rows.add("요점 첫째: 벌어진 폭의 비는 늘 축에서 끝까지의 길이 비", worst < 1e-9,
             f"24자세에서 비의 어긋남 {worst:.2g}. 점 두 개 구멍은 짧은 끝 60, 긴 끝 120 mm 라 2배, 점 하나 구멍은 90, 90 mm 라 1배")
    off = 0.0
    for r, b in HOLE_S.items():
        for w in MARKS:
            if theta_of(w, b) <= TH_MAX:
                h = theta_of(w, b) / 2
                for leg, s in (("A", -1), ("B", 1)):
                    off = max(off, abs(abs(tip(leg, "short", r, h)[1] - PV[1]) - w / 2))
                lw = 2 * abs(tip("A", "long", r, h)[1] - PV[1])
                seen_w.append(f"비 {r} 짧은 {w} 긴 {lw:.0f}")
    goal = [theta_of(20, 60), theta_of(30, 60), theta_of(20, 90), theta_of(30, 90), theta_of(40, 90)]
    ok_marks = off < 1e-9 and max(goal) <= TH_MAX - 1.0 and all(int(round((LEG - HOLE_S[2]) / HOLE_S[2] * w)) in MARKS for w in (20, 30))
    rows.add("요점 둘째: 눈금 줄에 짧은 끝을 맞추면 긴 끝도 눈금 줄에 옴", ok_marks,
             f"멈춤까지의 벌어진 각 {TH_MAX:.1f}도. 눈금 줄 읽기: " + ", ".join(seen_w))
    poses = [(r, float(h), float(h)) for r in (1, 2) for h in np.linspace(0.0, H, 9)] + [(r, float(s + c), float(s - c)) for r in (1, 2) for s in (0.0, H / 2) for c in (-(H - s), H - s)]
    v, who, n = X.overlap(statics(), movers, [(r, round(a, 3), round(b, 3)) for r, a, b in poses])
    rows.add("입체 겹침 0(눈금판·두 다리·꼬치·고리, 두 비와 두 멈춤 사이)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    stop = [float((movers((r, H + 0.6, H + 0.6))["다리 A"] ^ plate_solid()).volume()) for r in (1, 2)]
    stop += [float((movers((r, H + 0.6, H + 0.6))["다리 B"] ^ plate_solid()).volume()) for r in (1, 2)]
    shut = [float((movers((r, -1.0, -1.0))["다리 A"] ^ movers((r, -1.0, -1.0))["다리 B"]).volume()) for r in (1, 2)]
    rows.add("멈춤: 벌리는 끝은 눈금판의 두 기둥이, 오므리는 끝은 다리 B 의 발이 막음", min(stop) > 0.5 and min(shut) > 0.5,
             f"0.6도 더 벌리면 기둥에 {min(stop):.1f}, 1도씩 더 오므리면 발이 다리 A 에 {min(shut):.1f} 세제곱 mm 막힘")
    rows.add("스치는 짝의 틈: 눈금판과 다리 A, 두 다리 사이, 발과 눈금판, 기둥과 큰 구멍", min(ZA0 - PT, ZB0 - ZA1, FOOT_V[0] - W / 2, (BORE_D - BOSS_D) / 2) >= 0.3 - 1e-9,
             f"눈금판과 A {ZA0 - PT:.1f}, A 와 B {ZB0 - ZA1:.1f}, 발 옆 {FOOT_V[0] - W / 2:.1f}, 축 기둥 한쪽 {(BORE_D - BOSS_D) / 2:.2f} mm")
    jobs = [f"nip({r}, '{k}').run(0, 1)" for r in (1, 2) for k in KINDS]
    J, cpu = X.run_jobs(__file__, jobs)
    for r in (2, 1):
        for k in KINDS:
            res = nip(r, k).merge([J[f"nip({r}, '{k}').run(0, 1)"]])
            print(f"    끼임 비 {r} {k}: {res['ok']} F16 {res['F16']:.1f} F10 {res['F10']:.1f} 엄격 {res['strict16']:.1f} {res['strict10']:.1f}", file=sys.stderr)
            rows.pinch(res, f"손가락 끼임, 비 {r}, {TXT[k]}: 뒤판, 눈금판, 기둥, 꼬치, 다리 둘")
    rows.add(*X.hand_row(hand_table(), "손 힘(축 마찰, 눈금판에 끌리는 마찰, 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))
    reach = post_reach()
    f_post = X.HOLD * (LEG - HOLE_S[2]) / reach
    f_boss = X.HOLD * (1 + HOLE_S[1] / reach)
    arm = (ZB0 + ZB1) / 2 - PT
    z_a_hole = X.HOLD * HOLE_S[1] / seg_w(BORE_D)
    z_a_post = X.HOLD * (LEG - HOLE_S[2] - reach) / seg_w(0.0)
    z_b_mid, where_b = leg_b_press()
    z_b_tip = X.HOLD * max(LEG - sum(FOOT_S[1]) / 2, sum(FOOT_S[0]) / 2) / ((W / 2) * T ** 2 / 6)
    z_foot_side = X.HOLD * (ZB0 - ZA0) / ((FOOT_S[0][1] - FOOT_S[0][0]) * (FOOT_V[1] - FOOT_V[0]) ** 2 / 6)
    z_ear = X.HOLD * ((FOOT_V[0] + FOOT_V[1]) / 2 - W / 2) / ((FOOT_S[0][1] - FOOT_S[0][0]) * T ** 2 / 6)
    z_post = f_post * arm / X.wmod(POST_D)
    z_boss = f_boss * arm / X.wmod(BOSS_D, K.FIT_D)
    rows.stress([("다리의 축 구멍(짧은 끝을 옆으로 밂, 긴 끝 쪽은 기둥이 막음)", z_a_hole, X.LIM_P), ("다리가 기둥에 닿는 자리(긴 끝을 밂)", z_a_post, X.LIM_P),
                 (f"다리 B 를 위에서 누름(가장 나쁜 자리: {where_b})", z_b_mid, X.LIM_P), ("다리 B 끝을 위에서 누름(발 너머)", z_b_tip, X.LIM_P), ("받침 발을 옆에서 밂(층 사이)", z_foot_side, X.LIM_X),
                 ("받침 발 뿌리", z_ear, X.LIM_P), ("멈춤 기둥 뿌리", z_post, X.LIM_X), ("축 기둥 뿌리", z_boss, X.LIM_X)],
                note=f"모두 한 손 힘. 멈춤 기둥이 받는 힘 {f_post:.0f}, 축 기둥이 받는 힘 {f_boss:.0f} 뉴턴. 축 꼬치는 옆 힘을 받지 않음(두 다리 모두 눈금판의 축 기둥이 받침)")
    pegs = [K.hole(h) for h in hole_names]
    tips = [(*tip(l, e, r, h), (ZB0 + ZB1) / 2) for l in "AB" for e in ("short", "long") for r in (1, 2) for h in (0.0, H)]
    pull = X.anchor_pull(plate_plan(), pegs, {"다리 끝": tips, "멈춤 기둥": [(*p, ZB1) for p in post_centres()]})
    rows.pegs(pull, len(pegs))
    up = (0.0, 0.0, 1.0)
    built = [board_solid()]
    fs = fixed_sticks()
    path = X.assembly(built, [("눈금판", plate_solid(), up, 20.0)])
    built.append(plate_solid())
    first = [(n_, fs[n_], up, 30.0) for n_ in fs]
    path += X.assembly(built, first)
    built += [q[1] for q in first]
    for r in (2, 1):
        mv_ = movers((r, H / 2, H / 2))
        path += X.assembly(built, [("다리 A", mv_["다리 A"], up, 30.0), ("다리 B", mv_["다리 B"], up, 30.0), ("고리", ring(), up, 15.0)])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음(비를 바꿔 끼울 때도)", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([PV[0] + 25.0, PV[1], PT])
    eye = tuple(ctr + np.array([0.0, -1.18, 2.76]) * 120.0)
    goal_h = theta_of(20, 60) / 2
    items = {
        "네 끝과 눈금 줄": lambda q: [(*(np.array(tip(l, e, q[0], q[1])) + (dx, dy)), PT + 0.05) for l in "AB" for e in ("short", "long") for dx in (-6.0, 6.0) for dy in (0.0,) if not (e == "long" and dx < 0) and not (e == "short" and dx > 0)],
        "두 다리": lambda q: [(PV[0] + u * math.cos(math.radians(d)), PV[1] + u * math.sin(math.radians(d)), z + 0.05) for d, z in ((q[1], ZA1), (-q[2], ZB1)) for u in np.linspace(-HOLE_S[q[0]] + 8, LEG - HOLE_S[q[0]] - 8, 25)],
        "숫자": lambda q: [(NUM_X + dx, PV[1] + s * d, PT + 0.05) for s, d in ((1, 10.0), (-1, 15.0), (1, 20.0), (-1, 30.0)) for dx in (-2.0, 2.0)],
    }
    got = X.seen(items, lambda q: [*movers(q).values(), plate_solid(), *fixed_sticks().values(), ring()], [(r, goal_h, goal_h) for r in (1, 2)] + [(2, H, H), (1, H / 2, H / 2)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_P[1] <= 40 and RINGS == {2: 1}
             and Z_P[1] >= Z_RING1 and Z_H[1] >= PT,
             f"{CUT_TXT}. 앞 끝 높이 축 {Z_P[1]:g}, 붙드는 것 {Z_H[1]:g} mm. 고리 2 mm 1개")
    used = {}
    for t_ in Tx[1:]:
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    want = {}
    for s in SKEWERS:
        want[s["len"]] = want.get(s["len"], 0) + s["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == want and 4 <= len(Tx) <= 7 and hset == set(hole_names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def plate_fig(f, op=0.9):
    f.printed(plate_plan(), op)
    f.path(lines_plan(), "#475569", "none", 0)
    f.path(numbers_plan(), "#1e293b", "none", 0)
    for p in (PV, *post_centres()):
        f.path(Point(*p).buffer((BOSS_D if p == PV else POST_D) / 2, 32), "#fcd34d", "#92400e", 1.0)


def lega_shape(r, h):
    return placed(leg_plan().difference(lega_holes(r)), r, h)


def legb_shape(r, h):
    return placed(unary_union([legb_plan(), *ear_plans()]).difference(unary_union([shaft_holes(K.TURN_D), dots_plan()])), r, -h)


def leg_figs(f, r, h):
    f.path(lega_shape(r, h), "#fbbf24", "#92400e", 1.2)
    f.path(legb_shape(r, h), "#7dd3fc", "#075985", 1.2)
    for e in ear_plans():
        f.path(placed(e, r, -h), "none", "#075985", 0.8)


def ring_fig(f):
    f.path(Point(*PV).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
    f.skewer_end(*PV, name="")


def draw_assembly():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(점 두 개 구멍, 짧은 끝 20, 긴 끝 40)", "h", "start", px=True)
    f.at(590, 820, 4.3)
    f.board(cols=("A", "U"), rows=(1, 15))
    h = theta_of(20, 60) / 2
    plate_fig(f, 0.55)
    leg_figs(f, 2, h)
    ring_fig(f)
    for q in HOLDS:
        x, y = K.hole(q)
        f.skewer_end(x, y, name="")
        f.text(x + (5.0 if q[0] == "A" else 0.0), y + (4.0 if y < 90 else -6.0), q, "hn")
    f.text(PV[0], PV[1] + 14.0, PIV, "hn")
    f.label(*tip("A", "short", 2, h), -112, 168, "짧은 끝(20 짝)", "start", "s")
    f.label(*tip("A", "long", 2, h), 60, 168, "긴 끝(40 짝)", "start", "s")
    f.label(*placed(Point(150, 0), 2, h).coords[0], 4, 168, "다리 A(아래)", "start", "s")
    f.label(*placed(Point(140, 0), 2, -h).coords[0], 4, 10, "다리 B(위)", "start", "s")
    f.label(*placed(Point(168, -14), 2, -h).coords[0], 62, 10, "받침 발", "start", "s")
    f.label(*post_centres()[0], -45, 10, "벌림 멈춤 기둥", "start", "s")
    f.label(*PV, -112, 10, "축(고리)", "start", "s")
    f.text(0, -6, "짧은 끝이 20 벌어지면 긴 끝은 40. 축에서 끝까지 60 과 120 이라 2배예요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 1190)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm). 조립할 때는 뒤판을 눕혀요", "h", "start", px=True)

    def holes(pts, d):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(590, 610, 3.2)
    f.text(590, 70, f"눈금판(두께 {PT:g}). 줄은 홈, 둥근 기둥: 축 높이 {BOSS_TOP - PT:.1f}, 멈춤 높이 {ZB1 - PT:.1f}", "t", "middle", px=True)
    plate_fig(f, 1.0)
    holes([PV, *[K.hole(h) for h in HOLDS]], K.FIT_D)
    f.dimension(PLATE[0], PLATE[1] - 6, PLATE[2], PLATE[1] - 6, f"{PLATE[2] - PLATE[0]:g}(폭 {PLATE[3] - PLATE[1]:g})", (0, 14))
    f.at(230, 700, 4.2)
    f.text(600, 625, f"다리 A 점 두 개(2배). 두께 {T:g}, 폭 {W:g}, 큰 구멍 {BORE_D:g}", "t", "middle", px=True)
    f.printed(leg_plan(), 1.0)
    holes([(HOLE_S[2], 0)], BORE_D)
    holes([(s, 0) for s in DOTS[2]], DOT_D)
    f.dimension(0, -18, 60, -18, "60", (0, 12))
    f.dimension(60, -18, LEG, -18, "120", (0, 12))
    f.at(230, 860, 4.2)
    f.text(600, 805, "다리 A 점 하나(1배)", "t", "middle", px=True)
    f.printed(leg_plan(), 1.0)
    holes([(HOLE_S[1], 0)], BORE_D)
    holes([(s, 0) for s in DOTS[1]], DOT_D)
    f.dimension(0, -18, 90, -18, "90", (0, 12))
    f.dimension(90, -18, LEG, -18, "90", (0, 12))
    f.at(230, 1060, 4.2)
    f.text(600, 975, f"다리 B(두께 {T:g}, 발 높이 {ZB0 - ZA0:.1f}, 밑면에 깊이 {BORE_Z1 - ZB0:.1f} 둥근 홈, 구멍 사이 30)", "t", "middle", px=True)
    f.printed(legb_plan(), 1.0)
    for e in ear_plans():
        f.path(e, "#fde68a", "#b45309", 1.0)
    holes([(s, 0) for s in HOLE_S.values()], BORE_D)
    holes([(s, 0) for s in DOTS[2] + DOTS[1]], DOT_D)
    K.notes(f, 1160, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.   뽑을 부품: 눈금판, 다리 A 두 가지, 다리 B 하나씩"])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def step_poses():
    return theta_of(20, 60) / 2, theta_of(30, 60) / 2, theta_of(30, 90) / 2


def draw_steps():
    Tx = GUIDE["steps"]
    h20, h30, h1 = step_poses()
    base = plate_plan().difference(unary_union([lines_plan(), numbers_plan()]))
    boss = unary_union([Point(*p).buffer((BOSS_D if p == PV else POST_D) / 2, 24).exterior.buffer(0.6) for p in (PV, *post_centres())])
    base = base.difference(boss)
    pin = Point(*PV).buffer(K.RING_OD / 2, 24)
    a = lambda r, h: lega_shape(r, h)                                                        # noqa: E731
    b = lambda r, h: legb_shape(r, h)                                                        # noqa: E731
    sk = [PIV, *HOLDS]
    tl = lambda r, h, e: tip("A", e, r, h)                                                   # noqa: E731
    steps = [
        dict(cap=Tx[0], text=[(-60, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[base], sk=sk, text=[(30, 140, "I8 만 30 mm")]),
        dict(cap=Tx[2], old=[base], sk_old=sk, new=[a(2, h20)], text=[(-75, 120, "점 두 개 구멍")]),
        dict(cap=Tx[3], old=[base, a(2, h20)], sk_old=sk, new=[b(2, h20), pin], text=[(-75, 120, "2 mm 고리")]),
        dict(cap=Tx[4], old=[base, a(2, h20), b(2, h20), pin], sk_old=sk,
             arrows=[(tl(2, h20, "short")[0], 90 + 34, tl(2, h20, "short")[0], 90 + 14), (tl(2, h20, "long")[0], 90 + 42, tl(2, h20, "long")[0], 90 + 24)], text=[(-80, 132, "20 짝"), (80, 141, "어느 짝?")]),
        dict(cap=Tx[5], old=[base], sk_old=sk, new=[a(1, h1), b(1, h1), pin], text=[(-75, 126, "점 하나 구멍")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    h20, h30, h1 = step_poses()
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"409-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    return dict(turn=0, view=dict(az=-12, el=28, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("plate", plate_solid()), *[sk(SK_H, h, fs[f"꼬치 {h}"]) for h in HOLDS], sk(SK_P, PIV, fs["축 꼬치"])]),
        dict(text=Tx[2], add=[pr("leg-a2", lega(2, h20))]),
        dict(text=Tx[3], add=[pr("leg-b", legb(2, h20)), dict(kind="ring", t=2, solid=ring())]),
        dict(text=Tx[4], add=[]),
        dict(text=Tx[5], add=[pr("leg-a1", lega(1, h1).translate((0.0, 0.0, 45.0)))]),     # 바꿔 낄 다리를 위에 띄워 보임
    ])


if __name__ == "__main__":
    X.job_main(globals())
