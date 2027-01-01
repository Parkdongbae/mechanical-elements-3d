# 245 바요네트 이음 — 출력만으로 만들기
# 막대 A 옆의 핀이 소켓 B 의 L 자 홈 가로 끝에 있으면 위로 안 빠지고, A 를 돌려 세로 홈 밑에 맞추면 빠짐(설계표 245).
# 소켓은 두 덩이: 「홈 고리」(L 자 홈 + 뒤 날개, 뒤판에 꼬치)와 「밑통」(구멍 바닥, 바닥판에 섬). 홈의 바닥은 밑통의 혀 윗면.
#   한 덩이로는 가로 홈의 천장이나 바닥이 45도 넘게 뜬 면이 되어 나눔. 밑통은 아래에서 홈 고리에 끼우고, 홈 고리 아래 끝이 밑통 어깨를 눌러 안 들림.
# 좌표(mm): 뒤판 앞면 z = -15, 앞이 +z, 위가 +y. 소켓 축은 세로(x = 0, z = ZC). 각 psi: 정면이 0, 오른쪽이 +.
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
import checks_pinch as CP  # noqa: E402
X.HAND_N = CP.HAND

NO = 245
NAME = "바요네트 이음"
MODEL = "m245"
DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
ZC = 19.0                                              # 소켓 축의 앞뒤 자리
R_A, R_B = 18.5, 19.5                                  # 막대, 구멍(틈 1.0)
R_S, R_F = 27.0, 24.2                                  # 소켓 바깥, 홈 둘레의 낮은 면
FLAT = (-40.0, 20.0)                                   # 낮은 면의 각 범위(도)
PSI_V = -23.0                                          # 세로 홈(풀림)
SW = 7.5                                               # 홈 폭
Y_FLOOR = 14.0                                         # 구멍 바닥(막대 아래 끝)
Y_F = 58.25                                            # 가로 홈 바닥 높이(홈 고리 통의 아래 끝)
Y_C = Y_F + SW                                         # 가로 홈 천장
Y_PIN = 62.0                                           # 핀 가운데(막대가 바닥에 앉았을 때)
Y_RIM = 73.0                                           # 소켓 윗면
Y_SK = 48.25                                           # 치마 아래 끝(밑통 어깨)
R_N, R_K = 21.8, 22.1                                  # 밑통 목, 치마 안
FIT = 0.3                                              # 두 덩이의 틈
ROD_TOP = 90.0
PIN_IN, PIN_L = 7.0, 20                                # 핀 안쪽 끝 반지름, 길이
R_TIP = PIN_IN + PIN_L
LIFT = 62.0                                            # 막대를 다 빼는 높이
PL_X, PL_Z1 = 58.0, -9.0                               # 뒤 날개 반 폭, 앞면 z
RIB_X = 14.0
SK_PEG = 10
H_PEG = [f"{c}{r}" for r in (1, 4, 5) for c in "FGOP"]


# ═════════════════ 도우미 ═════════════════
def pol(r, psi):
    """소켓 축을 가운데로 위에서 본 점 (x, 앞뒤 v = -(z - ZC))"""
    return (r * math.sin(psi * DEG), -r * math.cos(psi * DEG))


def sector(a, b, r=60.0):
    n = max(int(abs(b - a) / 3) + 2, 3)
    return Polygon([(0, 0), *(pol(r, p) for p in np.linspace(a, b, n))])


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def radial(psi, r0, r1, w):
    """각 psi 쪽으로 뻗은 폭 w 의 띠"""
    return affinity.rotate(box(-w / 2, -r1, w / 2, -r0), psi, origin=(0, 0))


def outer():
    """소켓 바깥 윤곽(위에서): 홈 둘레만 낮은 면"""
    s = sector(*FLAT)
    return unary_union([circ(R_S).difference(s), circ(R_F).intersection(s)])


def leg_h(e=0.0):
    """가로 홈의 위에서 본 자리(각 범위). e: 폭에 더하는 양"""
    return unary_union([radial(PSI_V, 0.0, 45.0, SW + 2 * e), sector(PSI_V, 0.0, 45.0), radial(0.0, 0.0, 45.0, SW + 2 * e)])


def leg_v():
    return radial(PSI_V, 0.0, 45.0, SW)


def V(g, y0, y1):
    """위에서 본 윤곽(x, v)을 높이 y0~y1 의 입체로(세계 좌표)"""
    return K.prism(g, y0, y1).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ZC]])


def drop_down(r, x, y):
    """뒤 날개 구멍(홈 고리는 거꾸로 뽑으므로 지붕이 아래를 봄)"""
    s = r / math.sqrt(2)
    return unary_union([circ(r, (x, y), 64), Polygon([(x - s, y - s), (x + s, y - s), (x, y - r * math.sqrt(2))])])


def groove(x, y0, y1, hw, z0):
    """앞면의 세로 금(위 끝은 45도로 뾰족: 받침 없이 뽑힘)"""
    return K.prism(Polygon([(x - hw, y0), (x + hw, y0), (x + hw, y1), (x, y1 + hw), (x - hw, y1)]), z0, z0 + 20.0)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def body_solid():
    """밑통: 바닥판에 서는 통 + 목 + 가로 홈 바닥이 되는 혀"""
    o = outer()
    top = Y_F - 0.2
    tongue = o.intersection(leg_h(-FIT))
    m = V(o, K.BASE_TOP, Y_SK - FIT) + V(unary_union([circ(R_N), tongue]), Y_SK - FIT - 0.01, top)
    m -= V(circ(R_B), Y_FLOOR, top + 5)
    # 표시: 긴 금 = 잠김(psi 0), 짧은 금 둘 = 풀림(psi -23). 막대의 금과 줄을 맞춰 봄
    for psi, spans in ((0.0, ((18.0, 42.0),)), (PSI_V, ((18.0, 25.0), (33.0, 40.0)))):
        for y0, y1 in spans:
            g = groove(0.0, y0, y1, 1.0, R_F - 0.8).rotate((0.0, psi, 0.0)).translate((0.0, 0.0, ZC))
            m -= g
    return m


def plate_outline():
    return box(-PL_X, K.BASE_TOP, PL_X, Y_RIM)


@lru_cache(None)
def collar_solid():
    """홈 고리: L 자 홈이 뚫린 통 + 치마 + 뒤 날개(뒤판에 꼬치)"""
    o = outer()
    tube = V(o.difference(circ(R_B)), Y_F, Y_RIM)
    skirt = V(o.difference(circ(R_K)), Y_SK, Y_F + 0.01)
    cut = V(leg_h().difference(circ(8.0)), Y_SK - 1.0, Y_C) + V(leg_v().difference(circ(8.0)), Y_C - 0.02, Y_RIM + 5)
    plate = K.prism(plate_outline(), K.BOARD_FRONT, PL_Z1)
    rib = mf.Manifold.cube((2 * RIB_X, Y_RIM - Y_SK, ZC - R_B - 2.6 - PL_Z1 + 0.01)).translate((-RIB_X, Y_SK, PL_Z1 - 0.01))
    m = ((tube + skirt) - cut) + plate + rib
    for h in H_PEG:
        m -= K.prism(drop_down(K.FIT_D / 2, *K.hole(h)), K.BOARD_FRONT - 1, PL_Z1 + 1)
    return m


def rod_drill_y(r0, r1):
    """핀 구멍(가로, 눈물 꼴)"""
    r = K.FIT_D / 2
    s = r / math.sqrt(2)
    g = unary_union([circ(r, (0, Y_PIN), 64), Polygon([(-s, Y_PIN + s), (s, Y_PIN + s), (0, Y_PIN + r * math.sqrt(2))])])
    return K.prism(g, ZC + r0, ZC + r1)


@lru_cache(None)
def rod_solid():
    """막대 A(psi = 0, 바닥에 앉은 자세)"""
    m = V(circ(R_A), Y_FLOOR, ROD_TOP)
    m -= rod_drill_y(PIN_IN, R_A + 2)
    m -= groove(0.0, 76.0, 86.0, 1.2, ZC + R_A - 1.0)
    return m


@lru_cache(None)
def pin_solid():
    return mf.Manifold.cylinder(PIN_L, K.SKEWER_D / 2, circular_segments=32).translate((0, Y_PIN, ZC + PIN_IN))


def turned(m, psi, h=0.0):
    return m.translate((0, 0, -ZC)).rotate((0.0, psi, 0.0)).translate((0, h, ZC))


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, K.BOARD_FRONT))


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in H_PEG])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), K.BOARD_BACK, K.BOARD_FRONT),
         "바닥판": base_solid(), "밑통": body_solid(), "홈 고리": collar_solid()}
    for h in H_PEG:
        d[f"날개 꼬치 {h}"] = K.prism(circ(K.SKEWER_D / 2, K.hole(h), 32), K.BOARD_BACK, K.BOARD_BACK + SK_PEG)
    return d


def movers(psi, h):
    return {"막대": turned(rod_solid(), psi, h), "핀": turned(pin_solid(), psi, h)}


def cycle(u):
    """한 번의 놀이: (돌린 각, 들린 높이). 0~1 돌려 풀기, 1~2 들어 빼기"""
    return (PSI_V * u, 0.0) if u <= 1 else (PSI_V, LIFT * (u - 1))


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def upright(m):
    """세계의 위(+y)를 출력의 위(+z)로"""
    return m.rotate((90.0, 0.0, 0.0))


def upside(m):
    return m.rotate((-90.0, 0.0, 0.0))


PARTS = [
    dict(file="245-body.stl", label="밑통(소켓 아래 덩이)", count=1, make=lambda: flat_make(upright(body_solid())),
         pose="바닥을 아래로 세워서(구멍이 위). 벽 4겹, 채움 15퍼센트, 밝은 회색"),
    dict(file="245-collar.stl", label="홈 고리(L 자 홈 + 뒤 날개)", count=1, make=lambda: flat_make(upside(collar_solid())),
         pose="거꾸로 세워서(소켓 윗면과 날개 윗끝이 바닥). 벽 4겹, 채움 25퍼센트, 밝은 회색"),
    dict(file="245-rod.stl", label="막대 A", count=1, make=lambda: flat_make(upright(rod_solid())),
         pose="아래 끝을 바닥에 세워서. 벽 4겹, 채움 15퍼센트, 노랑"),
]
SKEWERS = [
    dict(len=PIN_L, count=1, use="막대 옆의 핀", at=[]),
    dict(len=SK_PEG, count=len(H_PEG), use="홈 고리 뒤 날개를 뒤판에(뒤판 뒤에서 꽂음)", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = []
CUT_TXT = f"{PIN_L} mm 1개, {SK_PEG} mm {len(H_PEG)}개"


# ═════════════════ 끼임 ═════════════════
FAR = (700.0, 700.0)


def _fat(e):
    return lambda g: g.buffer(e, 8) if e else g


def top_bodies(e, lifted):
    """위에서 본 핀 높이 단면(x, v). 손가락은 위에서 옴(앞면 높이 = y)"""
    fat = _fat(e)
    zv = lambda z0, z1: (ZC - z1, ZC - z0)                                       # noqa: E731
    bx = lambda x0, x1, z0, z1: box(x0, zv(z0, z1)[0], x1, zv(z0, z1)[1])         # noqa: E731
    d = {"뒤판": ("fix", fat(bx(*K.BOARD_X, K.BOARD_BACK, K.BOARD_FRONT)), K.BOARD_Y[1]),
         "핀": ("R", fat(radial(0.0, PIN_IN, R_TIP, K.SKEWER_D)), Y_PIN + K.SKEWER_D / 2),
         "막대": ("R", fat(circ(R_A).difference(radial(0.0, PIN_IN, 30.0, K.FIT_D))), ROD_TOP)}
    if not lifted:
        d["홈 고리"] = ("fix", fat(outer().difference(circ(R_B)).difference(leg_h())), Y_RIM)
        d["뒤 날개"] = ("fix", fat(unary_union([bx(-PL_X, PL_X, K.BOARD_FRONT, PL_Z1), bx(-RIB_X, RIB_X, PL_Z1 - 0.01, ZC - R_B - 2.6)])), Y_RIM)
    return d


def turn_paths():
    same = "축 둘레로 도는 길이라 둘레 오차와 상관없이 같음"
    return [X.Path("막대를 돌려 풀고 잠그기", lambda t, e: {"R": (t, (0.0, 0.0))}, PSI_V, 0.0, "swing", hand=[("R", pol(R_A, 0.0))], same=same)]


def free_paths():
    same = "축 둘레로 도는 길이라 둘레 오차와 상관없이 같음"
    return [X.Path("들어 올린 막대를 한 바퀴 돌리기", lambda t, e: {"R": (t, (0.0, 0.0))}, 0.0, 360.0, "loop", hand=[("R", pol(R_A, 0.0))], same=same)]


def rod_front(psi=0.0):
    return box(-R_A, Y_FLOOR, R_A, ROD_TOP)


def pin_front(psi):
    return circ(K.SKEWER_D / 2, (R_TIP * math.sin(psi * DEG), Y_PIN), 48)


def slot_front():
    xv = R_F * math.sin(PSI_V * DEG)
    return unary_union([box(xv - SW / 2, Y_F, SW / 2, Y_C), box(xv - SW / 2, Y_C - 0.01, xv + SW / 2, Y_RIM + 1)])


def front_bodies(e):
    fat = _fat(e)
    collar = unary_union([box(-R_S, Y_SK, R_S, Y_RIM)]).difference(slot_front())
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BASE_TOP, K.BOARD_X[1], K.BOARD_Y[1])), K.BOARD_FRONT),
            "바닥판": ("G", fat(box(K.BOARD_X[0], -2.0, K.BOARD_X[1], K.BASE_TOP)), K.BOARD_FRONT + 63.0),
            "홈 고리": ("fix", fat(collar), ZC + R_S),
            "뒤 날개": ("fix", fat(plate_outline()), PL_Z1),
            "밑통": ("B", fat(box(-R_S, K.BASE_TOP, R_S, Y_F - 0.2)), ZC + R_S),
            "막대": ("R", fat(rod_front()), ZC + R_A),
            "핀": ("P", fat(pin_front(0.0)), ZC + R_TIP)}


def fpose(R=(0, 0), P=(0, 0), B=(0, 0), G=(0, 0)):
    return {k: (0.0, (float(v[0]), float(v[1]))) for k, v in zip("RPBG", (R, P, B, G))}


def front_paths():
    same = "곧은 길과 축 둘레 길이라 둘레 오차와 상관없이 같음"
    pv = R_TIP * math.sin(PSI_V * DEG)
    px = lambda psi: R_TIP * math.sin(psi * DEG)                                 # noqa: E731
    return [
        X.Path("돌려 풀고 잠그기(앞에서 본 핀의 옆 움직임)", lambda t, e: fpose(P=(px(t), 0)), PSI_V, 0.0, "swing", same=same),
        X.Path("막대를 들어 빼고 다시 넣기", lambda t, e: fpose(R=(0, t), P=(pv, t)), 0.0, LIFT, "swing", same=same),
        X.Path("밑통을 홈 고리 아래에서 끼우기(바닥판에 놓기 전)", lambda t, e: fpose(R=FAR, P=FAR, B=(0, -t), G=FAR), 0.0, 55.0, "swing", same=same),
    ]


def plays():
    g = 0.5
    return {"R": [(0.0, g, 0.0), (0.0, -g, 0.0)]}


def front_plays():
    g = 0.5
    return {("R", "P"): [(0.0, g, 0.0), (0.0, -g, 0.0)]}


NP = {"B": "바닥판에 서고 홈 고리에 끼어 안 움직임", "G": "바닥판은 고정"}


def _world_to_top(m):
    return m.transform([[1, 0, 0, 0], [0, 0, -1, ZC], [0, 1, 0, 0]])


def top_solids(lifted):
    def f(path, t, e):
        h = Y_RIM + 8.0 - Y_PIN if lifted else 0.0
        m = {**statics(), **movers(float(t), h)}
        return [_world_to_top(v) for v in m.values()]
    return f


def front_solids(path, t, e):
    p = {q.name: q for q in front_paths()}[path].fn(float(t), e)
    s = statics()
    psi, h = 0.0, 0.0
    if "들어 빼고" in path:
        psi, h = PSI_V, float(t)
    elif "앞에서 본 핀" in path:
        psi = float(t)
    out = [v for n, v in s.items() if n not in ("밑통", "바닥판")]
    out.append(s["밑통"].translate((0, p["B"][1][1], 0)))
    if "밑통" not in path:
        out += [s["바닥판"], *movers(psi, h).values()]
    return out


@lru_cache(None)
def nip_turn():
    return X.Pinch(lambda e: top_bodies(e, False), turn_paths(), plays=plays(), rules=True, confirm=X.no_finger(top_solids(False)))


@lru_cache(None)
def nip_free():
    return X.Pinch(lambda e: top_bodies(e, True), free_paths(), plays=plays(), rules=True, confirm=X.no_finger(top_solids(True)))


@lru_cache(None)
def nip_front():
    return X.Pinch(front_bodies, front_paths(), plays=front_plays(), no_play=NP, rules=True, confirm=X.no_finger(front_solids))


# ═════════════════ 검사 ═════════════════
def stress_rows():
    H = X.HOLD
    d = K.SKEWER_D
    arm = R_F - (R_A - (R_B - R_A))                    # 막대가 틈만큼 뒤로 붙고 홈의 바깥 모서리가 핀을 누름
    r_mid = (R_B + R_F) / 2
    turn = H * R_A / r_mid                             # 막대 겉을 50 뉴턴으로 돌릴 때 홈 끝이 핀을 미는 힘
    t_tab, h_tab = R_F - R_B, Y_RIM - Y_C
    tab_arm = SW / 2 + r_mid * math.sin(-PSI_V * DEG / 2) + 0.5
    rim_f = H * (ROD_TOP - Y_FLOOR) / (Y_RIM - Y_FLOOR)
    ring_z = (Y_RIM - Y_F) * (R_S - R_B) ** 2 / 6
    return [("핀 꼬치(당길 때 홈 바깥 모서리가 누른다고 셈, 밖에 나온 길이)", X.skewer(H, arm, d, "외팔"), X.LIM_SK),
            ("핀 꼬치(잠긴 끝에 대고 막대를 50 뉴턴으로 돌림)", X.skewer(turn, arm, d, "외팔"), X.LIM_SK),
            ("가로 홈 위 턱(끝벽에서 가장 멀리 핀이 들어 올림, 굽힘)", H * tab_arm / (t_tab * h_tab ** 2 / 6), X.LIM_P),
            ("막대 윗끝을 앞으로 50 뉴턴: 소켓 윗고리의 앞 반쪽", rim_f * (R_S + R_B) / 2 / ring_z, X.LIM_P),
            ("막대 핀 구멍 자리(막대 윗끝을 옆으로 50 뉴턴)", H * (ROD_TOP - Y_PIN) / X.tube(R_A, K.FIT_D / 2), X.LIM_P),
            ("핀 구멍 벽 누름(핀이 구멍 입구를 누름)", H * 2 / (d * 6.0), X.LIM_P)]


def anchors():
    T = X.HOLD
    pts = {"막대 윗끝": [(0.0, ROD_TOP, ZC), (0.0, ROD_TOP, ZC + R_A)], "핀 끝": [(0.0, Y_PIN, ZC + R_TIP)],
           "소켓 윗면": [(0.0, Y_RIM, ZC + R_F), (-R_S, Y_RIM, ZC), (R_S, Y_RIM, ZC)]}
    more = {"잠긴 채 당김": [[((0.0, Y_C, ZC + R_B + 2), np.array((0.0, T, 0.0)))]]}
    return X.anchor_pull(plate_outline(), [K.hole(h) for h in H_PEG], pts, more, z0=K.BOARD_FRONT)


def seen():
    def slot_pts(u):
        out = []
        for psi in np.linspace(PSI_V - 6, 6, 25):
            for y in np.linspace(Y_F + 1, Y_RIM - 1, 14):
                x = R_A * math.sin(psi * DEG)
                xv = R_F * math.sin(PSI_V * DEG)
                if slot_front().contains(Point(R_F * math.sin(psi * DEG), y)) or (abs(x - xv) < 2 and y > Y_C):
                    out.append(np.array((R_F * math.sin(psi * DEG), y, ZC + R_F * math.cos(psi * DEG) - 0.3)))
        return out

    def pin_pts(u):
        psi, h = cycle(u)
        c = np.array(((R_TIP + 0.05) * math.sin(psi * DEG), Y_PIN + h, ZC + (R_TIP + 0.05) * math.cos(psi * DEG)))
        t = np.array((math.cos(psi * DEG), 0.0, -math.sin(psi * DEG)))
        return [c + a * t + np.array((0, b, 0)) for a in (-1.5, 0, 1.5) for b in (-1.5, 0, 1.5)]

    def stripe(u):
        psi, h = cycle(u)
        r = R_A + 0.3
        return [np.array((r * math.sin((psi + a) * DEG), y + h, ZC + r * math.cos((psi + a) * DEG))) for a in (-4, 0, 4) for y in np.linspace(76, 86, 8)]

    def solids(u):
        psi, h = cycle(u)
        return [v for n, v in {**statics(), **movers(psi, h)}.items() if n != "뒤판"]
    eye = X.model_eye((1.9, 2.55, 6.0), (0.0, 1.72, 0.25), (0.0, 62.0, ZC), 50.0)

    def slot_seen(u):
        """홈이 비어 있는 자리(핀이 막은 곳 포함)를 홈 입구 바로 안에서 봄"""
        return slot_pts(u)
    return X.seen({"L 자 홈": slot_seen, "핀": pin_pts, "막대의 금": stripe}, solids, [0.0, 0.5, 1.0, 1.25], eye)


def pin_stops():
    """실제 입체: (잠긴 채 위로 처음 걸리는 거리, 잠긴 쪽으로 더 돌 때 걸리는 각, 풀린 자리에서 위로 빠지는 동안 겹침 최대, 돌리는 동안 겹침 최대)"""
    fix = [body_solid(), collar_solid()]
    up = X.first_stop(turned(pin_solid(), 0.0), fix, (0.0, 1.0, 0.0), 8.0)
    over = next((a for a in np.arange(0.0, 12.0, 0.1) if X.hit(turned(pin_solid(), float(a)), fix[1]) > 1e-3), 12.0)
    out = max(sum(X.hit(m, f) for m in movers(PSI_V, float(h)).values() for f in fix) for h in np.arange(0.0, LIFT + 0.1, 1.0))
    rot = max(sum(X.hit(m, f) for m in movers(float(a), 0.0).values() for f in fix) for a in np.linspace(PSI_V, 0.0, 24))
    return up, float(over), out, rot


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    low = min(m.bounding_box()[1] for n, m in S0.items() if n in ("밑통", "홈 고리"))
    rows.add("자리: 날개 꼬치가 뒤판 구멍에, 구멍 둘레 살, 바닥판 윗면 아래로 안 내려감, 바닥판 앞 끝 안",
             all(K.name_of(*K.hole(h)) == h and plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_PEG)
             and low >= K.BASE_TOP - 1e-6 and ZC + R_S <= 48.0 and ZC - R_TIP > PL_Z1 + 0.5,
             f"구멍 {', '.join(H_PEG)}. 가장 낮은 곳 {low:.2f}(바닥판 윗면 {K.BASE_TOP:g}), 소켓 앞 끝 {ZC + R_S:g}, 돌린 핀의 뒤 끝과 날개 사이 {ZC - R_TIP - PL_Z1:.1f} mm")
    up, over, out, rot = pin_stops()
    rows.add("요점(실제 입체): 잠긴 자리에서는 위로 걸리고, 돌려 세로 홈에 맞추면 겹침 없이 다 빠짐",
             0.3 <= up[0] <= 2.0 and up[1] > 0.3 and out <= X.TOL_V and rot <= X.TOL_V,
             f"잠긴 채 위로 {up[0]:.2f} mm 에서 걸림, 돌리는 동안 겹침 {rot:.4f}, 풀린 자리에서 {LIFT:g} mm 빼는 동안 겹침 {out:.4f} 세제곱 mm, 잠김 쪽으로는 {over:.1f}도 더 가면 홈 끝에 닿음")
    half = SW / 2
    vals = {}
    for e in (0.3, -0.3):
        gap_r = (R_B - e) - (R_A + e)
        side = (half - e) - (K.SKEWER_D / 2 + e)
        updn = min(Y_PIN - K.SKEWER_D / 2 - e - (Y_F - 0.2 + e), Y_C - e - (Y_PIN + K.SKEWER_D / 2 + e))
        vals[e] = (gap_r, side, updn)
    rows.add("0.3 mm 크게·작게 뽑혀도 막대가 들어가고 돌고, 핀이 두 홈을 지남", all(min(v) > 0.05 for v in vals.values()),
             "; ".join(f"윤곽 {e:+g}: 막대와 구멍 틈 {v[0]:.2f}, 핀과 세로 홈 옆 틈 {v[1]:.2f}, 가로 홈 위아래 틈 {v[2]:.2f}" for e, v in vals.items()))
    skirt = (X.hit(body_solid().translate((0, 0.6, 0)), collar_solid()), X.hit(body_solid().translate((0, 0, 0.8)), collar_solid()), X.hit(body_solid().rotate((0, 0, 0)).translate((0, 0, -ZC)).rotate((0, 4, 0)).translate((0, 0, ZC)), collar_solid()))
    rows.add("밑통이 홈 고리에 잡힘: 위로, 앞으로, 돌아서 움직이면 걸림", min(skirt) > 0.5, f"0.6 올림 {skirt[0]:.1f}, 0.8 앞으로 {skirt[1]:.1f}, 4도 돌림 {skirt[2]:.1f} 세제곱 mm 겹침(걸린다는 뜻)")
    od = X.assembly([], [
        ("홈 고리", S0["홈 고리"], (0, 0, 1), 1),
        ("밑통", S0["밑통"], (0, -1, 0), 55),
        ("뒤판", S0["뒤판"], (0, 0, -1), 20), ("바닥판", S0["바닥판"], (0, -1, 0), 5),
        *((f"날개 꼬치 {h}", S0[f"날개 꼬치 {h}"], (0, 0, -1), SK_PEG + 2) for h in H_PEG),
        ("막대", turned(rod_solid(), PSI_V, LIFT), (0, 1, 0), 10),
        ("핀", turned(pin_solid(), PSI_V, LIFT), (math.sin(PSI_V * DEG), 0, math.cos(PSI_V * DEG)), PIN_L)])
    drop_in = X.slide_in(turned(rod_solid(), PSI_V) + turned(pin_solid(), PSI_V), [S0["밑통"], S0["홈 고리"]], (0, 1, 0), LIFT)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("넣는 차례대로 실제로 들어감(밑통은 아래에서, 꼬치는 뒤에서, 핀을 박은 막대는 위에서 세로 홈으로)", max(bad_[1], drop_in) <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]}), 막대와 핀을 함께 내림 {drop_in:.4f}")
    v, who, n = X.overlap(S0, lambda u: movers(*cycle(u)), [float(u) for u in np.linspace(0, 2, 41)])
    rows.add("실제 입체끼리 겹침 0(돌리기와 빼기 41자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    jobs = X.pinch_jobs("nip_turn()", 2) + X.pinch_jobs("nip_free()", 2) + X.pinch_jobs("nip_front()", 2)
    J_, cpu = X.run_jobs(__file__, jobs)
    rows.pinch(nip_turn().merge([J_[j] for j in X.pinch_jobs("nip_turn()", 2)]), "손가락 끼임(위에서 본 핀 높이 단면: 돌려 풀고 잠그기)")
    rows.pinch(nip_free().merge([J_[j] for j in X.pinch_jobs("nip_free()", 2)]), "손가락 끼임(위에서 본 단면: 들어 올린 막대를 한 바퀴 돌리기)")
    rows.pinch(nip_front().merge([J_[j] for j in X.pinch_jobs("nip_front()", 2)]), "손가락 끼임(앞에서 본 모습: 돌리기, 빼고 넣기, 밑통 끼우기)")
    rows.stress(stress_rows(), note="당기고 밀고 돌리는 힘은 모두 50 뉴턴. 핀은 홈 바깥 모서리가 눌러 가장 긴 팔로 셈")
    rows.pegs(anchors(), len(H_PEG))
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = max(p["make"]().volume() for p in PARTS) / 1000
    rows.add("출력물 하나의 부피 300 cm 세제곱 아래", vol < 300.0, f"가장 큰 것 {vol:.0f} cm 세제곱")
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and K.BOARD_BACK + SK_PEG >= K.BOARD_FRONT + 3.0 and abs(PIN_IN + PIN_L - R_TIP) < 1e-9
              and R_TIP - R_F >= 2.0 and R_A - PIN_IN >= 10.0)
    rows.add("꼬치 길이 5 mm 단위, 날개에 3 mm 넘게 물림, 핀은 막대에 10 mm 넘게 박히고 홈 밖으로 2 mm 넘게 나옴", ok_len,
             f"{CUT_TXT}. 날개에 {K.BOARD_BACK + SK_PEG - K.BOARD_FRONT:g}, 핀 박힘 {R_A - PIN_IN:g}, 낮은 면 밖으로 {R_TIP - R_F:.1f}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == sorted(used.items()) == sorted(by.items()) and 5 <= len(T) <= 9 and named == set(H_PEG)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="막대 A 의 옆에는 핀이 하나 박혀 있고, 소켓 B 의 벽에는 L 자 홈이 뚫려 있어요. 핀이 가로 홈 끝에 있으면 핀 위에 턱이 있어서 당겨도 안 빠져요. "
              "막대를 돌리면 핀이 가로 홈을 따라 세로 홈 밑으로 가요. 그때 들어 올리면 핀이 세로 홈을 따라 빠져요. 끼울 때는 거꾸로 내리고 돌려서 잠가요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "밑통을 홈 고리 아래에서 끼워 올려요. 밑통의 튀어나온 혀가 홈 고리의 틈에 들어가게 돌려 맞춰요. 긴 금과 짧은 금이 앞으로 와요.",
        "끼운 소켓을 뒤판 가운데 앞 바닥판에 세우고, 뒤 날개를 뒤판에 붙여 구멍을 맞춰요.",
        f"뒤판 뒤에서 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{PIN_L} mm 꼬치 1개를 막대 옆 구멍에 끝까지 눌러 박아요. 이것이 핀이에요. 핀을 왼쪽 앞의 세로 홈에 맞추고 막대를 끝까지 내려요. 막대의 금이 짧은 금 두 개와 줄이 맞아요.",
        "막대를 오른쪽으로 돌려 긴 금에 맞추고 위로 당겨 보세요. 핀이 턱에 걸려 안 빠져요.",
        "왼쪽으로 돌려 짧은 금에 맞춘 뒤 당기면 쑥 빠져요. 넣고, 돌려 잠그고, 당겨 보기를 되풀이해요.",
    ],
    ask=["핀이 가로 홈의 끝에 있을 때 막대를 당겨도 안 빠지는 까닭은 무엇일까요?",
         "L 자 홈의 가로 부분이 없으면 어떤 일이 생길까요?",
         "전구나 카메라 렌즈처럼 돌려서 끼우는 물건을 찾아 보세요. 무엇이 걸려서 안 빠질까요?"],
    simplify=[
        "책의 그림처럼 소켓은 하나지만, 받침 없이 뽑으려고 홈 고리와 밑통 두 덩이로 나눴어요. 가로 홈의 바닥은 밑통의 혀예요.",
        "그림에는 없는 뒤 날개를 달아 뒤판에 고정했어요. 막대는 손으로 잡고 돌리고 당겨요. 손잡이 막대는 따로 달지 않았어요.",
    ],
    note="모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 홈 고리는 거꾸로 세워 뽑아요. 막대가 빡빡하면 막대 겉과 구멍 안을 사포로 조금 갈아요. "
         "핀이 헐거워 빠지면 핀에 종이테이프를 한 겹 감아 박아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"소켓": ("#dfe3e8", "#64748b"), "밑": ("#c7ced8", "#475569"), "날개": ("#eef1f5", "#94a3b8"), "막대": ("#e8c04a", "#8a6a12"),
       "핀": ("#d8362f", "#7f1d1d"), "속": ("#8b95a3", "#475569")}


def pin_end(psi, h=0.0):
    return circ(K.SKEWER_D / 2, (R_TIP * math.sin(psi * DEG), Y_PIN + h), 48)


def pin_side(psi, h=0.0):
    x = R_TIP * math.sin(psi * DEG)
    return box(x - K.SKEWER_D / 2, Y_PIN + h - K.SKEWER_D / 2, x + K.SKEWER_D / 2, Y_PIN + h + K.SKEWER_D / 2)


def stripe_front(psi, h=0.0):
    x = R_A * math.sin(psi * DEG)
    return box(x - 1.2, 76 + h, x + 1.2, 87 + h)


def marks_front():
    xv = R_F * math.sin(PSI_V * DEG)
    return [box(-1, 18, 1, 43), box(xv - 0.9, 18, xv + 0.9, 26), box(xv - 0.9, 33, xv + 0.9, 41)]


def collar_front():
    return box(-R_S, Y_SK, R_S, Y_RIM).difference(slot_front())


def draw_socket(f, psi=0.0, h=0.0, body=True, rod=True, collar=True, plate=True):
    """앞에서 본 소켓과 막대"""
    if plate:
        f.path(plate_outline().difference(unary_union([K.fit_hole(*K.hole(n)) for n in H_PEG])), *COL["날개"], 1.0, 1.0)
    if body:
        f.path(box(-R_S, K.BASE_TOP, R_S, Y_F - 0.2), *COL["밑"], 1.0, 1.0)
        for g in marks_front():
            f.path(g, "#334155", "#334155", 0.3, 1.0)
    if rod:
        hide = unary_union([collar_front(), box(-R_S, K.BASE_TOP, R_S, Y_SK)]) if collar else Polygon()
        f.path(box(-R_A, Y_FLOOR + h, R_A, ROD_TOP + h).difference(hide).difference(slot_front() if collar else Polygon()), *COL["막대"], 1.0, 1.0)
    if collar:
        f.path(collar_front(), *COL["소켓"], 1.0, 1.0)
        if rod:
            f.path(slot_front().intersection(box(-R_A, Y_F, R_A, Y_RIM)), *COL["막대"], 0.8, 1.0)
    if rod:
        f.path(stripe_front(psi, h), "#5b4a10", "#5b4a10", 0.3, 1.0)
        f.path(pin_end(psi, h), *COL["핀"], 1.0, 1.0)


def draw_assembly():
    f = K.Fig(1600, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(잠긴 자리)", "h", "start", px=True)
    f.text(20, 48, "핀이 가로 홈 끝의 턱 밑에 있어 당겨도 안 빠져요. 막대를 왼쪽으로 돌려 세로 홈에 맞추면 빠져요", "s", "start", px=True)
    f.at(560, 860, 3.6)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    draw_socket(f)
    for h in H_PEG:
        f.text(K.hole(h)[0], K.hole(h)[1] + 4.0, h, "hn", "middle")
    for (x, y, tx, ty, t, a) in ((-8, 88, -122, 140, "막대 A", "end"), (-25, 70, -122, 112, "소켓 B(홈 고리)", "end"), (-9, 69, -122, 96, "L 자 홈", "end"),
                                 (-1.5, Y_PIN, -122, 80, "핀(꼬치)", "end"), (-22, 30, -122, 56, "밑통", "end"), (-9, 37, -122, 36, "풀림 금(짧은 둘)", "end"),
                                 (1, 30, 72, 34, "잠김 금(긴 하나)", "start"), (50, 66, 72, 90, "뒤 날개", "start"), (0.5, 84, 72, 130, "막대의 금", "start")):
        f.label(x, y, tx, ty, t, a)
    f.text(1010, 110, "위에서 본 핀 높이 단면(아래가 앞)", "t", "start", px=True)
    for i, (title, psi) in enumerate((("잠김: 핀이 턱 밑", 0.0), ("풀림: 핀이 세로 홈 밑", PSI_V))):
        cx = 1090 + 310 * i
        f.text(cx - 80, 150, title, "s", "start", px=True)
        f.at(cx, 270, 3.4)
        f.path(outer().difference(circ(R_B)).difference(leg_h()), *COL["소켓"], 1.0, 1.0)
        f.path(circ(R_A), *COL["막대"], 1.0, 1.0)
        f.path(affinity.rotate(radial(0.0, PIN_IN, R_TIP, K.SKEWER_D), psi, origin=(0, 0)), *COL["핀"], 1.0, 1.0)
    f.text(1010, 420, "세로 홈 위치에서 들어 빼기", "t", "start", px=True)
    f.at(1110, 830, 3.2)
    draw_socket(f, PSI_V, 22.0, plate=False)
    f.path(box(-30, 0, 30, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.0)
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", "핀 20 mm 는 막대에 박고, 10 mm 는 뒤판 뒤에서", "끈이나 고무줄은 필요 없어요")):
        f.text(1250, 560 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 700)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"body": (240, 300, 4.0), "collar": (740, 300, 3.6), "rod": (1180, 300, 4.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3, b[5] / 2):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", "s", "middle", px=True)
    K.notes(g, 590, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "홈 고리는 거꾸로(윗면이 바닥) 세워 뽑아요. 서포트는 필요 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    plate = plate_outline().difference(unary_union([K.fit_hole(*K.hole(n)) for n in H_PEG]))
    body = box(-R_S, K.BASE_TOP, R_S, Y_F - 0.2)
    sock = unary_union([collar_front(), body])
    rod = box(-R_A, Y_RIM, R_A, ROD_TOP)
    xv = R_TIP * math.sin(PSI_V * DEG)
    seated = [plate, sock, rod]
    up = affinity.translate(box(-R_A, Y_RIM, R_A, ROD_TOP), 0, 40)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], old=[affinity.translate(unary_union([collar_front(), plate]), 0, 60)], new=[body], arrows=[(70, 30, 70, 60)]),
        dict(cap=T[2], new=[sock, plate]),
        dict(cap=T[3], old=[sock, plate], sk=H_PEG),
        dict(cap=T[4], old=[plate, sock], sk_old=H_PEG, new=[up, pin_end(PSI_V, 40)], arrows=[(32, 130, 32, 100)]),
        dict(cap=T[5], old=seated, sk_old=H_PEG, new=[pin_end(0.0)], arrows=[(xv, 100, 3, 100), (0, 105, 0, 125)]),
        dict(cap=T[6], old=[plate, sock], sk_old=H_PEG, new=[up, pin_end(PSI_V, 40)], arrows=[(3, 62, xv, 62), (-34, 100, -34, 135)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 끼우거나 움직이는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    mv = lambda m: m.translate((0.0, 0.0, -K.BOARD_FRONT))                         # noqa: E731  단계 그림은 뒤판 앞면이 z = 0
    m = movers(PSI_V, 0.0)
    return dict(turn=0, view=dict(az=18, el=20), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("collar", mv(S_["홈 고리"])), pr("body", mv(S_["밑통"]))]),
        dict(text=T[2], add=[]),
        dict(text=T[3], add=[sk_(SK_PEG, h, mv(S_[f"날개 꼬치 {h}"])) for h in H_PEG]),
        dict(text=T[4], add=[pr("rod", mv(m["막대"])), sk_(PIN_L, None, mv(m["핀"]))]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
