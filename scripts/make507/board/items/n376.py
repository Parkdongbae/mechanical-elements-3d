# 376 동물 밟개 바퀴 — 출력만으로 만들기
# 큰 바퀴 안쪽 벽에 발판 턱 12개(30도마다)가 있고, 말(무게가 있는 인형)의 두 발 홈을 턱 둘에 얹어요.
# 말을 왼쪽으로 한 칸(30도) 올려 놓으면 무게가 바퀴 가운데보다 왼쪽에 실려 바퀴가 반시계로 돌고, 말은 다시 맨 아래로 와요.
# 또 한 칸 올려 놓으면 또 돌아요. 말이 걸어 오르는 일을 손이 대신해요. 모터는 없어요.
# 바퀴는 뒤판에 꼬치 12개로 건 둥근 받침판의 굵은 굴대에서 돌고, 앞은 마개가 막아요.
# 원본(src/mm507/models/m376.ts, docs/mm507-sheets/376.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각 b 는 반시계가 +. 바퀴와 말의 평면 윤곽은 바퀴 가운데가 원점.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 376
NAME = "동물 밟개 바퀴"
MODEL = "m376"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K9"                                             # 바퀴 가운데
H_PEG = ["E9", "Q9", "K3", "K15", "F6", "P6", "F12", "P12", "H4", "N4", "H14", "N14"]   # 받침판
P = K.hole(H_C)                                        # (0, 100)

# 바퀴
R_OUT, R_IN = 70.0, 65.0                               # 테 바깥, 안(말이 딛는 바닥)
STEP = 30.0                                            # 발판 턱 사이 각
CLEAT_A = [255.0 + STEP * k for k in range(12)]
CLEAT_H, CLEAT_W = 4.0, 4.0                            # 턱 높이(가운데 쪽으로), 폭
SP_OFF, SP_W = 16.0, 14.0                              # 바큇살(격자) 가운데선의 비킴, 폭
MID_HW = 23.0                                          # 가운데 네모 판 반 변
HUB_R = 13.0
POST_R = 7.0
BORE = 2 * POST_R + 0.6
PLATE_R = 66.0
CAP_R = 10.0

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 8.9                                             # 받침판 앞면
Z0 = 9.2                                               # 바퀴 뒷면
Z_SP = Z0 + 7.0                                        # 바큇살 앞면 16.2
Z_HUB = Z0 + 12.0                                      # 굴대 통 앞면 21.2
Z1 = Z0 + 22.0                                         # 테 앞면 31.2
ZH0, ZH1 = Z_SP + 0.5, Z_SP + 17.5                     # 말 뒤, 앞
Z_POST = Z_HUB + 0.15
Z_CAP0, Z_CAP1 = Z_POST + 0.05, 30.4
SK_AX, SK_PEG = 35, 15
Z_CAP_IN = -K.BOARD_T + SK_AX + 0.2
SLOT_C = 0.6                                           # 발 홈과 턱 사이 틈(둘레로)

RHO, G9 = 1.24e-3, 9.81e-3
MU_AX = 0.3                                            # 출력물끼리 마찰(어림)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def at_c(g):
    return affinity.translate(g, *P)


# ═════════════════ 평면 윤곽(바퀴 가운데가 원점) ═════════════════
@lru_cache(None)
def cleats_outline():
    return unary_union([rot(box(R_IN - CLEAT_H, -CLEAT_W / 2, R_IN + 0.6, CLEAT_W / 2), a) for a in CLEAT_A])


@lru_cache(None)
def rim_outline():
    """테와 발판 턱"""
    return unary_union([circ(R_OUT, n=384).difference(circ(R_IN, n=384)), cleats_outline()])


@lru_cache(None)
def lattice_outline():
    """격자 바큇살(75도 둘, -15도 둘)과 가운데 네모 판"""
    bars = [rot(box(-R_OUT, s * SP_OFF - SP_W / 2, R_OUT, s * SP_OFF + SP_W / 2), a) for a in (75.0, -15.0) for s in (-1, 1)]
    mid = rot(box(-MID_HW, -MID_HW, MID_HW, MID_HW), 75.0)
    return unary_union([*bars, mid]).intersection(circ(R_IN + 1.5, n=384))


# ── 말(맨 아래에 있을 때, 머리가 왼쪽) ──
HOOF_A = (255.0, 285.0)


def sector(r0, r1, a0, a1, n=16):
    return Polygon([pol(r1, a) for a in np.linspace(a0, a1, n)] + [pol(r0, a) for a in np.linspace(a1, a0, n)])


def slot(a):
    """발 홈: 말이 바닥 쪽(-y)으로 내려앉을 때 턱이 지나는 자리를 SLOT_C 만큼 넓힌 것"""
    c = rot(box(R_IN - CLEAT_H, -CLEAT_W / 2, R_IN + 0.6, CLEAT_W / 2), a)
    return MultiPoint([*c.exterior.coords, *affinity.translate(c, 0, 9.0).exterior.coords]).convex_hull.buffer(SLOT_C, 4)


@lru_cache(None)
def horse_outline():
    hoofs = [sector(52.0, R_IN - 0.3, a - 6.5, a + 6.5) for a in HOOF_A]
    legs = [Polygon([(-22.0, -40.0), (-12.0, -40.0), (-11.5, -55.0), (-20.0, -53.0)]),
            Polygon([(12.0, -40.0), (22.0, -40.0), (20.0, -53.0), (11.5, -55.0)])]
    body = box(-19.0, -46.0, 19.0, -36.0).buffer(6.0, 16)
    haunch = circ(14.0, (19.0, -40.0))
    neck = Polygon([(-23.0, -42.0), (-13.0, -31.0), (-28.0, -19.0), (-37.0, -24.0)])
    head = affinity.rotate(box(-45.0, -26.0, -27.0, -15.0).buffer(-2.0).buffer(2.0, 8), 28.0, origin=(-30.0, -21.0))
    ears = Polygon([(-31.0, -18.0), (-27.5, -8.0), (-23.0, -18.0)]).buffer(1.0, 4)
    tail = Polygon([(26.0, -30.0), (36.0, -34.0), (39.0, -46.0), (31.0, -49.0)]).buffer(1.0, 4)
    g = unary_union([*hoofs, *legs, body, haunch, neck, head, ears, tail])
    g = g.difference(unary_union([slot(a) for a in HOOF_A]))
    g = g.difference(cleats_outline().buffer(SLOT_C - 0.05)).difference(circ(200.0).difference(circ(R_IN - 0.3, n=384)))
    if g.geom_type != "Polygon":
        parts = sorted(g.geoms, key=lambda q: -q.area)
        if parts[1].area > 2.0:
            raise ValueError(f"말 윤곽이 조각남 {[round(q.area, 1) for q in parts]}")
        g = parts[0]
    return g


def eye_eng():
    """말 눈(얕게 판 점)"""
    return affinity.rotate(Point(-37.0, -18.5), 28.0, origin=(-30.0, -21.0)).buffer(1.4, 8)


@lru_cache(None)
def plate_local():
    return circ(PLATE_R, n=192)


def holes_xy():
    return [P, *(K.hole(h) for h in H_PEG)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(at_c(plate_local()), 0.0, Z_PL) + cyl(POST_R, Z_PL - 0.01, Z_POST, P)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def wheel_local():
    # 뒤 층은 평면에서 한 번에 합침. 앞의 테는 옆면이 뒤 층과 겹치지 않게 0.05 mm 안으로 들여 0.2 mm 겹쳐 올림(같은 면끼리 합치면 STL 에 구멍이 남)
    back = unary_union([rim_outline(), lattice_outline(), circ(HUB_R)])
    m = K.prism(back, Z0, Z_SP) + K.prism(rim_outline().buffer(-0.05, 4), Z_SP - 0.2, Z1) + cyl(HUB_R - 0.05, Z_SP - 0.2, Z_HUB)
    return m - cyl(BORE / 2, 0.0, 50.0)


@lru_cache(None)
def horse_local():
    return K.prism(horse_outline(), ZH0, ZH1) - K.prism(eye_eng(), ZH1 - 0.8, ZH1 + 1.0)


@lru_cache(None)
def cap_local():
    """마개(앞이 막힌 고리). 뒷면이 z = 0"""
    return cyl(CAP_R, 0.0, Z_CAP1 - Z_CAP0) - cyl(K.FIT_D / 2, -1.0, Z_CAP_IN - Z_CAP0, n=64)


def place(m, b):
    return m.rotate((0, 0, b)).translate((P[0], P[1], 0))


def movers(b):
    return {"바퀴": place(wheel_local(), b), "말": place(horse_local(), b)}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침판": frame_asm(), "굴대 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_AX), "마개": cap_local().translate((P[0], P[1], Z_CAP0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(0.0, 360.0, 73)]
ASM = -STEP                                            # 조립 그림의 자세: 말을 왼쪽으로 한 칸 올려 놓은 때


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="376-wheel.stl", label="밟개 바퀴(테, 발판 턱, 바큇살이 한 몸)", count=1, make=lambda: flat_make(wheel_local()),
         pose="바큇살이 있는 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="376-horse.stl", label="말(두 발에 홈)", count=1, make=lambda: flat_make(horse_local()),
         pose="눈이 파인 앞면이 위로 가게 눕혀 뽑아요(서포트 없이). 무거워야 하니 채움 100퍼센트, 밝은 색"),
    dict(file="376-base.stl", label="받침판(둥근 판과 굴대가 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="둥근 판을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="376-cap.stl", label="마개(앞이 막힌 고리)", count=1, make=lambda: flat_make(cap_local().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 구멍이 위로 가게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="굴대 속을 지나 마개를 무는 축", at=[H_C]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침판을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = []

CUT_TXT = f"{SK_AX} mm 1개, {SK_PEG} mm {len(H_PEG)}개"

GUIDE = dict(
    principle="말이 바퀴 안 왼쪽으로 올라서면 말의 무게가 바퀴 가운데보다 왼쪽에 실려요. 그 무게가 바퀴를 돌려서 바닥이 발밑으로 빠지고, 말은 다시 맨 아래로 와요. "
              "말이 계속 올라가려고 하면 바퀴가 계속 돌아요. 여기서는 손으로 말을 한 칸씩 올려 놓아 말의 걸음을 대신해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 가운데에 대고 {SK_PEG} mm 꼬치 6개를 {', '.join(H_PEG[:6])} 구멍에 끝까지 꽂아요.",
        f"{SK_PEG} mm 꼬치 6개를 {', '.join(H_PEG[6:])} 구멍에 끝까지 꽂아요. 꼬치 끝이 판 앞면보다 튀어나오면 사포로 갈아요.",
        f"{SK_AX} mm 꼬치 1개를 가운데 굴대 속으로 {H_C} 구멍에 뒤판 뒷면까지 꽂아요.",
        "바퀴를 바큇살이 뒤쪽으로 가게 들고 가운데 구멍을 굴대에 끼워요. 손으로 돌려 잘 도는지 봐요.",
        "마개를 굴대 앞의 꼬치 끝에 눌러 끼워요. 바퀴가 눌리지 않고 돌 만큼만 밀어요. 헐거우면 꼬치 끝에 종이테이프를 한 겹 감아요.",
        "말을 머리가 왼쪽에 가게 앞에서 넣어, 두 발의 홈을 맨 아래 턱 두 개에 씌워요. 바퀴가 흔들리다 멈출 때까지 기다려요.",
        "말을 빼서 왼쪽으로 한 칸 올라간 턱 두 개에 씌우고, 손을 살짝 놓아요. 바퀴가 어느 쪽으로 도는지, 말이 어디에서 멈추는지 봐요. 몇 번이고 되풀이해요.",
    ],
    ask=["말을 왼쪽이 아니라 오른쪽으로 한 칸 올려 놓으면 바퀴는 어느 쪽으로 돌까요?",
         "말이 맨 아래에 있을 때는 왜 바퀴가 돌지 않을까요?",
         "말에 클립을 붙여 더 무겁게 하면 바퀴의 움직임이 어떻게 달라질까요?"],
    simplify=[
        "3D 모델의 말은 다리를 움직이며 제자리에서 걸어요. 여기서는 다리가 움직이지 않는 말을 손으로 한 칸(30도)씩 올려 놓아요. 그래서 바퀴는 쉬지 않고 돌지 않고 한 칸씩 돌아요.",
        "말이 미끄러지지 않게 바퀴 안쪽에 발판 턱 12개를 더하고, 말의 발에 홈을 냈어요(책 그림과 3D 모델에는 없어요). 진짜 밟개 바퀴에도 이런 발판이 있어요.",
        "테의 작은 못 16개는 뺐어요. 바큇살 하나를 빨갛게 칠하면 도는 것이 잘 보여요.",
        "바큇살 격자는 부러지지 않게 3D 모델보다 굵게 하고 테, 가운데 통과 한 몸으로 했어요.",
        "굴대는 둥근 받침판에 붙은 굵은 굴대로 바꾸고 받침판은 꼬치로 뒤판에 걸었어요. 바퀴 가운데는 바닥판과 사이에 손가락이 끼지 않게 3D 모델보다 15 mm 위예요.",
        "바퀴가 돌리던 배의 물레바퀴나 고기 꼬챙이는 만들지 않았어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 바퀴는 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트, "
         "말은 채움 100퍼센트, 받침판은 벽 6겹으로 뽑아요. 바퀴의 가운데 구멍과 굴대의 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "바퀴가 뻑뻑하면 굴대를 사포로 살살 갈아요. 말은 앞이 트인 바퀴에 얹혀 있으니 판을 기울이면 빠질 수 있어요.",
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
def horse_weight():
    """(무게 g, 무게중심 x, y) 속이 찬 것"""
    g = horse_outline()
    return float(horse_local().volume()) * RHO, g.centroid.x, g.centroid.y


@lru_cache(None)
def drive():
    """말을 왼쪽으로 한 칸 올려 놓았을 때의 셈(N, mm)"""
    mh, cx, cy = horse_weight()
    mw = mass_g(wheel_local())
    Wh, Ww = mh * G9, mw * G9
    q = rot(Point(cx, cy), ASM)
    drive_t = -q.x * Wh
    fr = MU_AX * (Wh + Ww) * POST_R
    r_c = math.hypot(cx, cy)
    offset = math.atan2(cx, -cy) / DEG                          # 말 무게중심이 발 사이 가운데에서 비켜난 각(+ 는 오른쪽)
    rest = math.asin(min(fr / (Wh * r_c), 1.0)) / DEG
    # 넘어짐: 기울인 중력이 지나는 선이 두 발 바닥의 끝 안에 드는가
    g = (-math.sin(ASM * DEG), -math.cos(ASM * DEG))
    low = R_IN - 0.3
    foot = pol(low, HOOF_A[1] + 6.5)
    t = (foot[1] - cy) / g[1]
    margin = foot[0] - (cx + g[0] * t)
    tip = math.atan2(foot[0] - cx, cy - foot[1]) / DEG
    # 마른 마찰에서 버티는 가장 큰 마찰 계수
    mu_max = drive_t / ((Wh + Ww) * POST_R)
    return dict(mh=mh, mw=mw, drive=drive_t, fric=fr, ratio=drive_t / fr, offset=offset, rest=rest, margin=margin, tip=tip, mu_max=mu_max, rc=r_c)


@lru_cache(None)
def wheel_balance():
    """바퀴만의 무게중심이 축에서 벗어난 거리 mm"""
    m = wheel_local()
    vol, mx, my = 0.0, 0.0, 0.0
    for z in np.arange(Z0 + 0.25, Z1, 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            vol += g.area
            mx += g.area * g.centroid.x
            my += g.area * g.centroid.y
    return math.hypot(mx / vol, my / vol)


def zin(h, b):
    """판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def rim_span():
    """바큇살 끝 사이에서 받침 없는 가장 긴 테의 현 길이 mm"""
    ends = lattice_outline().intersection(circ(R_IN + 1.4, n=384).difference(circ(R_IN + 0.2, n=384)))
    angs = sorted(math.atan2(g.centroid.y, g.centroid.x) / DEG % 360 for g in ends.geoms)
    gap = max((angs[(i + 1) % len(angs)] - a) % 360 for i, a in enumerate(angs))
    return 2 * R_IN * math.sin(gap / 2 * DEG), len(angs)


def stress_rows():
    H = X.HOLD
    span, _ = rim_span()
    arm = R_IN - MID_HW
    neck_w = 11.0
    return [("굴대 뿌리(바퀴 테 앞 끝을 50 뉴턴으로 옆으로 밀 때)", X.post_stress(H * (Z1 - Z_PL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("바큇살(테를 앞뒤로 50 뉴턴으로 밀 때, 바큇살 둘만 받는다고 봄)", H * arm / 2 / X.slab(SP_W, Z_SP - Z0), X.LIM_P),
            ("테(바큇살 사이 가장 긴 곳의 가운데를 50 뉴턴으로 누름, 두 끝이 받치기만 한다고 봄)", H * span / 4 / zin(R_OUT - R_IN, Z1 - Z0), X.LIM_P),
            ("발판 턱 뿌리(턱 끝을 50 뉴턴)", H * CLEAT_H / zin(CLEAT_W, Z1 - Z0), X.LIM_P),
            ("말 목(머리를 옆으로 50 뉴턴)", H * 20.0 / zin(neck_w, ZH1 - ZH0), X.LIM_P),
            ("말 목(머리를 앞뒤로 50 뉴턴)", H * 20.0 / zin(ZH1 - ZH0, neck_w), X.LIM_P),
            ("말 발 홈 옆 살(턱에 걸려 50 뉴턴)", H * (CLEAT_H + SLOT_C) / zin(3.0, ZH1 - ZH0), X.LIM_P),
            ("말 꼬리(끝을 앞뒤로 50 뉴턴)", H * 14.0 / zin(ZH1 - ZH0, 7.0), X.LIM_P),
            ("받침판 굴대 구멍 둘레(굴대가 받는 힘 50 뉴턴)", X.KT_HOLE * H / ((2 * POST_R - K.FIT_D) * (Z_POST - Z_PL)), X.LIM_P)]


def pull():
    tips = [(P[0] + R_OUT * math.cos(a * DEG), P[1] + R_OUT * math.sin(a * DEG), z) for a in range(0, 360, 15) for z in (Z0, Z1)]
    horse = [(P[0] + p[0], P[1] + p[1], ZH1) for p in ((-44.0, -18.0), (32.0, -50.0), (-27.0, -8.0))]
    return X.anchor_pull(at_c(plate_local()), holes_xy(), {"바퀴 테": tips, "말": horse, "마개": [(P[0], P[1], Z_CAP1)]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 틀 꼬치는 끝이 판 앞면에서 0.1 mm 밖에 안 나와 받침판과 한 덩어리로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"테와 발판 턱": ("P", fat(rim_outline()), Z1),
            "바큇살": ("P", fat(lattice_outline().difference(circ(BORE / 2))), Z_SP),
            "굴대 통": ("P", fat(circ(HUB_R).difference(circ(BORE / 2))), Z_HUB),
            "말": ("P", fat(horse_outline()), ZH1),
            "받침판": ("fix", fat(unary_union([at_c(plate_local()), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])), Z_PL),
            "굴대": ("fix", fat(circ(POST_R, P)), Z_POST),
            "마개": ("fix", fat(circ(CAP_R, P)), Z_CAP1),
            "굴대 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, P)), -K.BOARD_T + SK_AX),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def turn_path():
    def fn(t, e):
        return {"P": (t, P)}
    return X.Path("바퀴를 말과 함께 한 바퀴", fn, 0.0, 360.0, "loop", same="바퀴와 말은 굴대를 도는 것뿐이라 길이 뽑기 오차에 안 바뀜")


def plays():
    g = BORE / 2 - POST_R
    return {"P": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def turn(b, x, y, z):
        q = rot(Point(x, y), b)
        return np.array([P[0] + q.x, P[1] + q.y, z])

    def horse_(b):
        return [turn(b, x, y, ZH1 + 0.05) for x, y in ((-34, -20), (-24, -32), (-10, -42), (0, -42), (10, -42), (18, -40), (-16, -48), (16, -48))]

    def cleats_(b):
        return [turn(b, *pol(R_IN - 2.0, a), Z1 + 0.05) for a in CLEAT_A]

    def spokes_(b):
        return [turn(b, *rot(Point(u, s * SP_OFF), a).coords[0], Z_SP + 0.05) for a in (75.0, -15.0) for s in (-1, 1) for u in (-48.0, -38.0, 38.0, 48.0)]

    def solids(b):
        return [m for k, m in {**statics(), **movers(b)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((1.0, 1.9, 5.6), (0.0, 1.65, 0.1), (0.0, 92.5, 16.0), 50.0)
    return X.seen({"말": horse_, "발판 턱": cleats_, "바큇살": spokes_}, solids, [float(v) for v in np.linspace(-STEP, 0.0, 7)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에, 바퀴가 바닥판 위와 뒤판 안, 받침판 구멍 둘레 살 2 mm 이상",
             all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_PEG)) and P[1] - R_OUT - K.BASE_TOP >= 8.0 and P[1] + R_OUT <= K.BOARD_Y[1] - 2.0
             and all(at_c(plate_local()).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy()),
             f"가운데 {H_C}, 받침판 꼬치 {', '.join(H_PEG)}. 바퀴 지름 {2 * R_OUT:g}, 아래 끝 높이 {P[1] - R_OUT:g}(바닥판 윗면 {K.BASE_TOP:g}), 위 끝 {P[1] + R_OUT:g}")
    d = drive()
    rows.add("요점: 왼쪽으로 한 칸 올려 놓은 말의 무게가 바퀴를 반시계로 돌려 말이 맨 아래 쪽으로 돌아옴", d["drive"] > 0 and d["ratio"] >= 2.0,
             f"말 {d['mh']:.0f} 그램(속이 참), 바퀴 {d['mw']:.0f} 그램. 돌리는 힘(돌림힘) {d['drive']:.1f}, 굴대 마찰(계수 {MU_AX}) {d['fric']:.1f} 뉴턴 mm, {d['ratio']:.1f}배. 마찰 계수 {d['mu_max']:.2f}까지 돎")
    rows.add("말이 맨 아래 가까이에서 멈춤: 바퀴만은 무게가 고르고, 말의 무게중심 비킴과 마찰로 남는 각이 한 칸의 반 아래",
             wheel_balance() <= 0.2 and abs(d["offset"]) + d["rest"] <= STEP / 2,
             f"바퀴 무게중심이 축에서 {wheel_balance():.3f} mm, 말 무게중심 비킴 {abs(d['offset']):.1f}도, 마찰로 남는 각 {d['rest']:.1f}도")
    rows.add("올려 놓은 말이 뒤로 안 넘어짐: 무게의 선이 뒷발 바닥 끝 안쪽", d["margin"] >= 6.0 and d["tip"] >= STEP + 12.0,
             f"뒷발 끝까지 여유 {d['margin']:.1f} mm, 넘어지기 시작하는 기울기 {d['tip']:.0f}도(올려 놓는 곳 {STEP:g}도)")
    h = horse_outline()
    fits = [rot(h, -STEP * k).intersection(rim_outline()).area for k in range(12)]
    gap_c = h.distance(cleats_outline())
    loose = next((a for a in np.arange(0.0, 12.0, 0.1) if rot(h, a).intersection(rim_outline()).area > 0.05), 12.0)
    rows.add("말의 발 홈이 12자리 어느 턱 둘에도 맞고 헐겁게 걸림", max(fits) < 0.01 and 0.3 <= gap_c and loose <= 4.0,
             f"겹침 최대 {max(fits):.4f} 제곱 mm, 턱과 틈 {gap_c:.2f} mm, 바퀴 안에서 비껴 도는 각 {loose:.1f}도")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 테와 발판 턱, 바큇살, 굴대 통, 말, 받침판, 굴대, 마개, 굴대 꼬치, 뒤판, 바닥판(틀 꼬치는 받침판에 합침)")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴(바퀴, 바큇살, 턱, 말, 받침판)")
    rows.pegs(pull(), len(holes_xy()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(5도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    stop = {"바퀴 앞": X.first_stop(m["바퀴"], [S["마개"]], (0, 0, 1)), "바퀴 뒤": X.first_stop(m["바퀴"], [S["받침판"]], (0, 0, -1)),
            "말 뒤": X.first_stop(m["말"], [m["바퀴"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침판이 바퀴의 앞뒤를, 바큇살이 말의 뒤를 막음", all(w > 0.02 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + f". 마개는 꼬치에 {-K.BOARD_T + SK_AX - Z_CAP0:.0f} mm 끼워 마찰로 버팀. 말은 앞이 트여 있어 손으로 빼고 넣음")
    z = (0, 0, 1)
    order = [("받침판", S["받침판"], z, 30), *((f"틀 꼬치 {h_}", S[f"틀 꼬치 {h_}"], z, 30) for h_ in H_PEG), ("굴대 꼬치", S["굴대 꼬치"], z, 40),
             ("바퀴", m["바퀴"], z, 40), ("마개", S["마개"], z, 20), ("말", m["말"], z, 30)]
    od = X.assembly([S["뒤판"], S["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and Z_CAP0 + 5.0 <= -K.BOARD_T + SK_AX <= Z_CAP_IN and Z_CAP1 - Z_CAP_IN >= 0.8
              and -K.BOARD_T + SK_PEG >= Z_PL)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 마개에 5 mm 넘게 물리고 끝이 마개 속", ok_len,
             f"{CUT_TXT}. 굴대 꼬치 끝 {-K.BOARD_T + SK_AX:g}(마개 {Z_CAP0:.2f}에서 {Z_CAP1:g}, 속 바닥 {Z_CAP_IN:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    by = sorted((s_["len"], s_["count"]) for s_ in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h_ for t_ in T for h_ in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == by and 5 <= len(T) <= 9 and named == {H_C, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"판": ("#b9916a", "#6b4f2a"), "바큇살": ("#c79a6b", "#7a4f22"), "테": ("#8a5a34", "#4a2e16"), "말": ("#f4e8cc", "#7a6a45"), "마개": ("#cbd5e1", "#475569")}


def front(b):
    """앞에서 본 모양(세계 좌표). 말은 각 b, 바퀴는 30도 되풀이라 b 만큼 돌려 그림"""
    mv = lambda g: at_c(rot(g, b))                                             # noqa: E731
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    return {"판": at_c(plate_local()).difference(holes), "바큇살": mv(lattice_outline().difference(circ(BORE / 2))), "테": mv(rim_outline()),
            "통": at_c(circ(HUB_R).difference(circ(BORE / 2))), "말": mv(horse_outline().difference(eye_eng())), "마개": circ(CAP_R, P)}


def draw_assembly():
    f = K.Fig(1660, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "말을 왼쪽으로 한 칸 올려 놓으면 바퀴가 시계 반대쪽으로 돌고 말은 다시 맨 아래로 와요", "s", "start", px=True)
    s = 4.2
    f.at(600, 800, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, g0 = front(ASM), front(0.0)
    f.path(g["판"], *COL["판"], 1.0, 0.9)
    f.path(g["바큇살"], *COL["바큇살"], 1.0, 0.8)
    f.path(g["통"], *COL["바큇살"], 1.0, 1.0)
    f.path(g["테"], *COL["테"], 1.1, 1.0)
    f.path(g0["말"], "none", "#7a6a45", 1.0, 0.6)
    f.path(g["말"], *COL["말"], 1.2, 1.0)
    f.path(g["마개"], *COL["마개"], 1.0, 1.0)
    f.arc_arrow(P[0], P[1], R_OUT + 6, 20, 70)
    for h in H_PEG:
        f.text(*K.hole(h), h, "hn", "middle")
    q = rot(Point(-34, -20), ASM)
    f.label(P[0] + q.x, P[1] + q.y, -122, 98, "말", "end")
    q = pol(R_IN - 2, 165)
    f.label(P[0] + q[0], P[1] + q[1], -122, 124, "발판 턱", "end")
    q = pol(R_OUT - 2, 140)
    f.label(P[0] + q[0], P[1] + q[1], -122, 152, "바퀴 테", "end")
    q = rot(Point(52, 16), -15)
    f.label(P[0] + q.x, P[1] + q.y, 122, 90, "바큇살", "start")
    f.label(P[0] + 5, P[1] + 5, 122, 140, f"마개({H_C})", "start")
    f.label(P[0] + 43, P[1] + 26, 122, 118, "받침판", "start")
    f.label(P[0] + 26, P[1] - 42, 122, 22, "흐린 선: 맨 아래의 말", "start")
    f.text(1270, 90, "옆에서 본 가운데(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 8.0, 1290, 200
    fig_x = lambda z: x0 + (z + 6) * k                                          # noqa: E731
    f.raw(f'<rect x="{fig_x(-6):.1f}" y="{y - 3}" width="{SK_AX * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 52), (0, Z_PL, "받침판", 60), (Z0, Z_HUB, "바퀴 통", 40), (Z_CAP0, Z_CAP1, "마개", 24))):
        f.raw(f'<rect x="{fig_x(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fig_x((a + b) / 2):.1f}" y="{y + 80 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"한 번에 올리는 칸: {STEP:.0f}도(턱 하나)", f"꼬치: {CUT_TXT}", "말의 무게로만 돌아요(모터 없음)")):
        f.text(1270, 340 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"wheel": (320, 380, 3.4), "horse": (850, 200, 3.8), "base": (840, 635, 2.6), "cap": (1150, 635, 5.0)}
    more = {"wheel": [f"테 안지름 {2 * R_IN:g}, 턱 {CLEAT_H:g} x {CLEAT_W:g}, 바큇살 폭 {SP_W:g}, 가운데 구멍 {BORE:g}"], "horse": [f"두께 {ZH1 - ZH0:g}, 발 홈 2곳"],
            "base": [f"판 {Z_PL:g}, 굴대 지름 {2 * POST_R:g}"], "cap": [f"막힌 구멍 지름 {K.FIT_D:g}"]}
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
            g.text(cx, cy + hh * s + 30 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "네 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q0, q = front(0.0), front(ASM)
    base = [q0["판"]]
    wheel = [q0["바큇살"], q0["테"], q0["통"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=base, sk=H_PEG[:6]),
        dict(cap=T[2], old=base, sk=H_PEG[6:], sk_old=H_PEG[:6]),
        dict(cap=T[3], old=base, sk=[H_C], sk_old=H_PEG),
        dict(cap=T[4], new=wheel, old=base),
        dict(cap=T[5], new=[q0["마개"]], old=[*base, *wheel]),
        dict(cap=T[6], new=[q0["말"]], old=[*base, *wheel, q0["마개"]]),
        dict(cap=T[7], new=[q["말"]], old=[*base, *wheel, q0["마개"]], spin=[(P[0], P[1], R_OUT + 4, 20, 70)], arrows=[(-8, 33, -34, 40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "S"), rows=(1, 15), per_row=4, pw=350,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m0, m = movers(0.0), movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", S["받침판"]), *(sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG[:6])]),
        dict(text=T[2], add=[sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG[6:]]),
        dict(text=T[3], add=[sk_(SK_AX, H_C, S["굴대 꼬치"])]),
        dict(text=T[4], add=[pr("wheel", m0["바퀴"])]),
        dict(text=T[5], add=[pr("cap", S["마개"])]),
        dict(text=T[6], add=[pr("horse", m0["말"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
