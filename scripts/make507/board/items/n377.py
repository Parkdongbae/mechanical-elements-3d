# 377 사람이 밟는 디딜 방아 바퀴(밟개 바퀴) — 출력만으로 만들기
# 통 바깥에 디딤판 12장(30도마다). 사람 추의 발을 3시 쪽 디딤판에 걸고 꼬치 못으로 막으면, 추의 무게가 바퀴 가운데보다
# 오른쪽에 실려 통이 시계 방향으로 돌고, 같은 굴대의 큰 톱니바퀴가 작은 톱니바퀴(방아 톱니)를 거꾸로 두 배 빠르게 돌려요.
# 사람이 다음 디딤판을 밟아 오르는 일은 손이 대신해요(못을 빼고 추를 다시 3시 디딤판으로). 모터는 없어요.
# 뒤판에 꼬치 12개로 건 받침판의 굵은 굴대에서 통이 돌고, 네모 끝에 끼운 팔이 작은 톱니를 붙잡아요.
# 원본(src/mm507/models/m377.ts, docs/mm507-sheets/377.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 통 각 b 는 반시계가 +(밟개 바퀴는 시계 방향이라 b 가 작아짐).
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

NO = 377
NAME = "사람이 밟는 디딜 방아 바퀴"
MODEL = "m377"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K9"                                            # 통 가운데
H_PEG = ["G7", "G9", "G11", "I13", "K13", "M13", "O11", "O9", "O7", "M5", "K5", "I5"]   # 받침판
P = K.hole(H_C)                                        # (0, 100)

# 통
R_CORE, R_TIP = 55.0, 68.5                             # 통 바깥(앞면은 끝까지 평평), 디딤판 끝
N_TREAD, STEP = 10, 36.0
TREAD_W = 9.8                                          # 디딤판 두께(둘레 방향)
R_PIN = 63.5                                           # 못 구멍의 반지름
# 톱니(통 가운데가 원점)
MOD, Z_G, Z_P, BL = 1.9, 24, 12, 0.25
RG, RP = MOD * Z_G / 2, MOD * Z_P / 2
DIST = RG + RP                                         # 축 사이 34.2, 작은 톱니 끝이 47.5 까지(사람 추 58.5 와 11 mm: 가는 손가락이 눌리지 않음)
PIN_DEG = 215.0                                        # 작은 톱니가 있는 쪽
Q = (DIST * math.cos(PIN_DEG * DEG), DIST * math.sin(PIN_DEG * DEG))
RATIO = Z_G / Z_P
# 굴대와 팔
POST_R, SQ = 8.0, 11.0                                 # 굴대 반지름, 앞 끝 네모
BORE = 2 * POST_R + 0.6
PLATE_R = 56.0
PPOST_R = 4.0                                          # 팔에 붙은 작은 굴대
PBORE = 2 * PPOST_R + 0.6
ARM_W, ARM_END_R, HUB_R = 14.0, 5.0, 13.0
R_FOOT = 58.5                                          # 사람 추의 가장 안쪽(팔 끝 41 과 17 mm 떨어져 손가락이 눌리지 않음)
SQ_HOLE = SQ + K.FIT_D - K.SKEWER_D                     # 꼭 끼는 네모 구멍

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 8.9                                             # 받침판 앞면
Z0 = 9.2                                               # 통 뒷면
Z1 = Z0 + 22.0                                         # 통, 디딤판 앞면 31.2
ZG0, ZG1 = Z1 + 0.6, Z1 + 6.6                          # 톱니 31.8 ~ 37.8
Z_SQ = ZG1 + 0.2                                       # 굴대 네모 시작 38.0
ZA0, ZA1 = ZG1 + 0.4, ZG1 + 8.4                        # 팔 38.2 ~ 46.2
ZH0 = Z0 - 2.5                                         # 사람 추의 뒷벽 6.7 ~ 8.9
SK_PEG, SK_NAIL = 15, 30
Z_NAIL1 = ZH0 + SK_NAIL                                # 못 앞 끝 36.7(디딤판 앞으로 5.5)

RHO, G9 = 1.24e-3, 9.81e-3
MU_AX = 0.3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


def at_c(g):
    return affinity.translate(g, *P)


def square(side, c=(0.0, 0.0)):
    return box(c[0] - side / 2, c[1] - side / 2, c[0] + side / 2, c[1] + side / 2)


# ═════════════════ 평면 윤곽(통 가운데가 원점) ═════════════════
@lru_cache(None)
def treads_outline():
    return unary_union([rot(box(R_CORE - 0.8, -TREAD_W / 2, R_TIP, TREAD_W / 2), STEP * k) for k in range(N_TREAD)])


@lru_cache(None)
def drum_outline():
    """통(앞면이 평평한 둥근 통)과 디딤판. 못 구멍은 빼고"""
    return unary_union([circ(R_CORE, n=384), treads_outline()])


def nail_holes():
    return unary_union([circ(K.FIT_D / 2, pol(R_PIN, STEP * k), 64) for k in range(N_TREAD)])


@lru_cache(None)
def gear_outline():
    return K.gear(Z_G, MOD, bl=BL)


def mesh_phase():
    """통 각 0 에서 작은 톱니를 돌려 둘 각: 겹치지 않는 구간의 가운데"""
    a, b = gear_outline(), K.gear(Z_P, MOD, bl=BL)
    pitch = 360.0 / Z_P
    u = np.arange(0.0, pitch, 0.1)
    free = [a.intersection(affinity.translate(rot(b, float(v)), *Q)).area < 1e-6 for v in u]
    if not any(free) or all(free):
        raise ValueError("톱니 물림 자리를 못 찾음")
    start = next(i for i in range(len(u)) if free[i] and not free[i - 1])
    n = 0
    while free[(start + n) % len(u)]:
        n += 1
    return float(u[start] + 0.1 * (n - 1) / 2) % pitch


PHASE = None


def phase():
    global PHASE
    if PHASE is None:
        PHASE = mesh_phase()
    return PHASE


def pinion_outline():
    """작은 톱니(제 가운데가 원점, 각 0)"""
    return K.gear(Z_P, MOD, bl=BL)


# ── 사람 추(3시 디딤판에 올라선 자세, 통 가운데가 원점) ──
@lru_cache(None)
def person_outline():
    """겉 윤곽(뒷벽 모양). 통 가운데에서 58.5 ~ 72.5, 디딤판(0도)에 올라 위의 디딤판(36도) 아래까지. 왼쪽을 보고 선 옆모습"""
    foot = box(R_FOOT - 1.0, -9.0, 71.6, 9.0).buffer(-1.5).buffer(1.5, 6)
    leg = Polygon([(64.0, 8.0), (71.0, 8.0), (68.5, 17.0), (63.0, 16.0)])            # 곧게 편 다리
    bent = unary_union([K.stadium((65.0, 16.0), (58.8, 14.5), 5.0), K.stadium((58.8, 14.5), (60.5, 9.0), 4.5)])   # 무릎을 접어 올린 다리
    torso = K.stadium((65.3, 17.0), (62.5, 23.5), 9.0)
    neck = K.stadium((62.0, 23.5), (60.4, 26.5), 4.6)
    head = circ(5.6, (59.4, 29.7), 64)
    nose = Polygon([(54.6, 30.8), (52.4, 28.9), (54.9, 27.7)]).buffer(0.6, 4)
    arm = unary_union([K.stadium((61.5, 23.0), (56.5, 20.5), 4.6), circ(2.8, (56.3, 20.5), 32)])   # 앞으로 뻗은 팔과 손
    g = unary_union([foot, leg, bent, torso, neck, head, nose, arm])
    g = g.difference(circ(R_FOOT, n=384).difference(box(40.0, 18.0, 62.0, 40.0)))       # 디딤판 홈 쪽(아래)만 통에서 58.5 떨어뜨림
    if g.geom_type != "Polygon":
        raise ValueError("사람 윤곽이 조각남")
    return g


def person_slot():
    """디딤판이 들어오는 홈(바깥에서 가운데 쪽으로 밀어 끼움)"""
    return box(R_CORE - 2.0, -TREAD_W / 2 - 0.3, R_TIP + 0.3, TREAD_W / 2 + 0.3)


def face_eng():
    """눈, 팔소매, 허리띠, 신의 경계(앞면에 얕게 판 자국). 가장자리와 서로에게서 살 2 mm 넘게 남김"""
    eye = circ(1.2, (58.8, 30.2), 24)
    sleeve = LineString([(61.0, 20.0), (63.5, 21.8)]).buffer(0.5, 4)
    belt = LineString([(62.0, 16.2), (68.0, 17.3)]).buffer(0.5, 4)
    shoe = LineString([(64.0, 8.0), (70.0, 8.0)]).buffer(0.5, 4)
    room = person_outline().difference(person_slot()).buffer(-2.2)
    return unary_union([eye, sleeve, belt, shoe]).intersection(room)


@lru_cache(None)
def plate_local():
    return circ(PLATE_R, n=192)


def arm_outline():
    """팔(통 가운데가 원점): 네모 구멍 둘레의 둥근 판에서 작은 굴대까지"""
    n = (-Q[1] / DIST * ARM_W / 2, Q[0] / DIST * ARM_W / 2)
    bar = Polygon([n, (Q[0] + n[0], Q[1] + n[1]), (Q[0] - n[0], Q[1] - n[1]), (-n[0], -n[1])])
    return unary_union([circ(HUB_R), bar, circ(ARM_END_R, Q)])


def arm_plan():
    return arm_outline().difference(square(SQ_HOLE))


def holes_xy():
    return [K.hole(h) for h in H_PEG]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(at_c(plate_local()), 0.0, Z_PL) + cyl(POST_R, Z_PL - 0.01, Z_SQ, P) + K.prism(square(SQ, P), Z_SQ - 0.01, ZA1)
    for c in [P, *holes_xy()]:                          # 가운데 구멍은 굴대를 앞뒤로 뚫음(꼬치는 안 꽂음. 안쪽 벽이 굴대를 튼튼하게 함)
        m -= cyl(K.FIT_D / 2, -1.0, 60.0, c, 64)
    return m


@lru_cache(None)
def drum_local():
    """통 + 디딤판 + 큰 톱니 한 몸. 뒷면 z = Z0. 톱니는 통 앞면에 0.2 겹쳐 올림"""
    m = K.prism(drum_outline(), Z0, Z1)
    m += K.prism(gear_outline(), Z1 - 0.2, ZG1)
    return m - K.prism(nail_holes(), 0.0, 60.0) - cyl(BORE / 2, 0.0, 60.0)


@lru_cache(None)
def person_local():
    g = person_outline()
    hole = circ(K.FIT_D / 2, (R_PIN, 0.0), 64)
    m = K.prism(g.difference(hole), ZH0, Z0 - 0.3)
    m += K.prism(g.buffer(-0.03, 4).difference(person_slot()), Z0 - 0.5, Z1)
    return m - K.prism(face_eng(), Z1 - 0.8, Z1 + 1.0) - K.prism(hole, 0.0, Z0)


@lru_cache(None)
def pinion_local():
    return K.prism(pinion_outline().difference(circ(PBORE / 2, n=64)), ZG0, ZG1)


@lru_cache(None)
def arm_local():
    """팔과 작은 굴대 한 몸(통 가운데가 원점)"""
    return K.prism(arm_plan(), ZA0, ZA1) + cyl(PPOST_R, ZG0 + 0.1, ZA0 + 0.01, Q)


def place(m, b):
    return m.rotate((0, 0, b)).translate((P[0], P[1], 0))


def pinion_angle(b):
    return phase() - RATIO * b


def movers(b):
    return {"통": place(drum_local(), b), "사람": place(person_local(), b), "못": place(sk((R_PIN, 0.0), ZH0, Z_NAIL1), b),
            "작은 톱니": pinion_local().rotate((0, 0, pinion_angle(b))).translate((P[0] + Q[0], P[1] + Q[1], 0))}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침판": frame_asm(),
         "팔": arm_local().translate((P[0], P[1], 0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(0.0, -360.0, 73)]
ASM = 0.0                                              # 조립 그림의 자세: 3시 디딤판에 추를 건 때


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="377-drum.stl", label="밟개 바퀴(통, 디딤판, 큰 톱니가 한 몸)", count=1, make=lambda: flat_make(drum_local()),
         pose="평평한 뒷면을 바닥에 놓고 톱니가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="377-person.stl", label="사람 추(발에 홈과 못 구멍)", count=1, make=lambda: flat_make(person_local()),
         pose="못 구멍만 있는 뒷벽을 바닥에 놓고 눈과 홈이 위를 보게 뽑아요(서포트 없이). 무거워야 하니 채움 100퍼센트, 밝은 색"),
    dict(file="377-pinion.stl", label="작은 톱니바퀴(방아 톱니)", count=1, make=lambda: flat_make(pinion_local()), pose="눕혀 뽑아요(서포트 없이)"),
    dict(file="377-base.stl", label="받침판(둥근 판과 굴대가 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="둥근 판을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="377-arm.stl", label="팔(네모 구멍과 작은 굴대가 한 몸)", count=1, make=lambda: flat_make(arm_local().rotate((180, 0, 0))),
         pose="넓은 앞면을 바닥에 놓고 작은 굴대가 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
]
SKEWERS = [
    dict(len=SK_NAIL, count=1, use="사람 추를 디딤판에 거는 못(손으로 꽂고 뺌)", at=["디딤판"]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침판을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = []

CUT_TXT = f"{SK_NAIL} mm 1개, {SK_PEG} mm {len(H_PEG)}개"

GUIDE = dict(
    principle="사람이 통 바깥의 디딤판을 밟으면 사람 무게가 바퀴 가운데보다 한쪽에 실려요. 그 무게가 디딤판을 아래로 눌러 통을 돌리고, "
              "같은 굴대의 큰 톱니바퀴가 함께 돌면서 작은 톱니바퀴를 반대쪽으로 두 배 빠르게 돌려요. 여기서는 사람 추를 손으로 다시 걸어 사람의 걸음을 대신해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판의 굵은 굴대가 {H_C} 구멍 앞에 오게 뒤판에 대고 {SK_PEG} mm 꼬치 6개를 {', '.join(H_PEG[:6])} 구멍에 끝까지 꽂아요.",
        f"{SK_PEG} mm 꼬치 6개를 {', '.join(H_PEG[6:])} 구멍에 끝까지 꽂아요. 꼬치 끝이 판 앞면보다 튀어나오면 사포로 갈아요.",
        "밟개 바퀴를 큰 톱니가 앞으로 오게 굴대에 끼워요. 손으로 돌려 잘 도는지 봐요.",
        "팔의 작은 굴대에 작은 톱니바퀴를 끼운 채, 팔의 네모 구멍을 굴대의 네모 끝에 끝까지 눌러 끼워요. 작은 톱니가 왼쪽 아래에 가게 하고 톱니를 맞물려요. 헐거우면 네모 끝에 종이테이프를 한 겹 감아요.",
        f"사람 추의 발 홈을 3시 쪽 디딤판에 바깥에서 끼우고, {SK_NAIL} mm 꼬치 못 1개를 앞에서 디딤판과 추의 뒷벽까지 밀어 넣은 뒤 손을 놓아요. 통과 두 톱니가 어느 쪽으로 도는지 봐요.",
        "추가 아래까지 내려가면 못을 빼고, 추를 다시 3시 쪽 디딤판에 걸어요. 사람이 계단을 한 칸씩 밟아 오르는 것과 같아요.",
    ],
    ask=["사람 추를 맨 아래 디딤판에 걸면 통은 돌까요? 3시 쪽에 걸 때와 왜 다를까요?",
         "통이 한 바퀴 돌 때 작은 톱니바퀴는 몇 바퀴 돌까요? 톱니 수를 세어 확인해 봐요.",
         "사람이 계속 같은 높이에 머무르며 걸으면 통은 어떻게 될까요?"],
    simplify=[
        "3D 모델의 사람은 손잡이 막대를 잡고 다리를 움직이며 올라요. 여기서는 다리가 움직이지 않는 사람 추를 손으로 다시 걸어요. 그래서 통은 계속 돌지 않고 한 번에 사분의 일 바퀴쯤 돌아요.",
        "손잡이 막대와 비스듬한 판자는 뺐어요. 사람 추는 손으로 걸기 쉽게 바퀴의 앞뒤 가운데에 섰어요.",
        "디딤판은 30장에서 10장으로 줄이고 더 두껍게 했어요. 못을 꽂을 구멍을 냈어요.",
        "판화의 큰 톱니바퀴에는 맞물리는 상대가 그려져 있지 않아요. 여기서는 방아를 돌리는 것처럼 작은 톱니바퀴 하나와 그것을 붙잡는 팔을 더했어요.",
        "큰 톱니바퀴는 통 앞면에 붙여 한 몸으로 했고, 굴대는 둥근 받침판에 붙여 뒤판에 꼬치로 걸었어요. 통 가운데 높이는 3D 모델보다 30 mm 위예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 통은 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트, "
         "사람 추는 채움 100퍼센트, 받침판과 팔은 벽 6겹으로 뽑아요. 톱니와 구멍의 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "통이 뻑뻑하면 굴대를 사포로 살살 갈아요. 못이 헐거우면 종이테이프를 한 겹 감아요. 톱니가 도는 동안에는 톱니 사이에 손가락을 넣지 않아요.",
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


def centroid(m, step=0.5):
    """속이 고른 입체의 앞에서 본 무게중심"""
    b = m.bounding_box()
    vol, mx, my = 0.0, 0.0, 0.0
    for z in np.arange(b[2] + step / 2, b[5], step):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            vol += g.area
            mx += g.area * g.centroid.x
            my += g.area * g.centroid.y
    return mx / vol, my / vol


@lru_cache(None)
def drive():
    """추를 3시 디딤판에 걸었을 때의 셈(N, mm)"""
    mh = float(person_local().volume()) * RHO
    mn = math.pi * (K.SKEWER_D / 2) ** 2 * SK_NAIL * 0.7e-3
    cx, cy = centroid(person_local())
    md, mp = mass_g(drum_local()), mass_g(pinion_local())
    Wh, Wd, Wp = (mh + mn) * G9, md * G9, mp * G9
    T = cx * Wh
    fr_d = MU_AX * (Wh + Wd) * POST_R
    # 작은 톱니: 제 무게와 맞물림 힘에 마찰. 맞물림 힘 F 는 F RP cos20 = 마찰 MU (Wp + F) PPOST_R
    F = MU_AX * Wp * PPOST_R / (RP * math.cos(20 * DEG) - MU_AX * PPOST_R)
    fr_p = MU_AX * (Wp + F) * PPOST_R * RATIO
    fr = fr_d + fr_p
    rc = math.hypot(cx, cy)
    off = math.atan2(cy, cx) / DEG
    dx, dy = centroid(drum_local())
    imb = md * G9 * math.hypot(dx, dy)
    rest = math.asin(min(fr / (Wh * rc), 1.0)) / DEG
    turn = 90.0 + off - rest                                   # 3시에서 무게중심이 맨 아래 가까이까지
    return dict(mh=mh + mn, md=md, mp=mp, T=T, fr=fr, ratio=T / fr, off=off, rc=rc, rest=rest, turn=turn, imb=imb)


def gear_mesh():
    """맞물림: 헐거운 각(작은 톱니, 도)의 최소와 최대, 겹친 넓이 최대"""
    a, b = gear_outline(), pinion_outline()
    lo, hi = X.gear_play(a, b, (0.0, 0.0), Q, -RATIO, 360.0 / Z_G, phase())
    area = 0.0
    for t in np.linspace(0.0, 360.0 / Z_G, 31):
        area = max(area, rot(a, float(t)).intersection(affinity.translate(rot(b, pinion_angle(float(t))), *Q)).area)
    return lo, hi, area


def zin(h, b):
    """판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def stress_rows():
    H = X.HOLD
    tooth_root = math.pi * MOD / 2 - BL + 2 * 1.25 * MOD * math.tan(20 * DEG)
    web = R_TIP - R_CORE
    T_arm = H * DIST                                       # 작은 톱니 자리를 둘레 쪽으로 50 뉴턴
    w_sq = 0.208 * SQ ** 3 * (1 - (K.FIT_D / SQ) ** 4)     # 속에 구멍이 뚫린 네모 막대의 비틀림 단면 계수
    n_face = T_arm / (4 * SQ / 3)                          # 네모 네 면이 비틀림을 받는 힘
    wall = HUB_R - SQ_HOLE / 2 * math.sqrt(2)
    slot_back = X.slab(R_TIP - R_FOOT - K.FIT_D + 3.0, Z0 - 0.3 - ZH0)
    return [("굴대 뿌리(못 앞 끝 높이에서 통을 50 뉴턴으로 옆으로 밀 때)", X.post_stress(H * (Z_NAIL1 - Z_PL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("굴대 네모 끝의 비틀림(팔 끝을 50 뉴턴으로 옆으로 밀 때, 층 사이 한계와 견줌)", T_arm / w_sq, X.LIM_X),
            ("팔 네모 구멍 모서리 살(같은 50 뉴턴)", X.KT_HOLE * n_face / 2 / (wall * (ZA1 - ZA0)), X.LIM_P),
            ("팔 앞뒤 굽힘(작은 톱니 자리를 50 뉴턴으로 뒤로 누를 때)", H * (DIST - POST_R) / X.slab(ARM_W, ZA1 - ZA0), X.LIM_P),
            ("작은 굴대 뿌리(작은 톱니를 50 뉴턴으로 옆으로 밀 때)", X.post_stress(H * (ZA0 - (ZG0 + ZG1) / 2), PPOST_R), X.LIM_X),
            ("디딤판 뿌리(디딤판 끝을 둘레 쪽으로 50 뉴턴)", H * web / zin(TREAD_W, Z1 - Z0), X.LIM_P),
            ("디딤판 못 구멍 둘레(못이 50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((TREAD_W - K.FIT_D) * (Z1 - Z0)), X.LIM_P),
            ("톱니 이 뿌리(이 하나에 50 뉴턴)", 6 * H * 2.25 * MOD / ((ZG1 - ZG0) * tooth_root ** 2), X.LIM_P),
            ("사람 추 목(머리를 옆으로 50 뉴턴)", H * 7.0 / zin(6.0, Z1 - Z0), X.LIM_P),
            ("사람 추 팔(끝을 50 뉴턴)", H * 7.0 / zin(5.0, Z1 - Z0), X.LIM_P),
            ("사람 추 접은 다리(끝을 50 뉴턴)", H * 6.0 / zin(6.0, Z1 - Z0), X.LIM_P),
            ("사람 추 홈 옆 살(추를 둘레 쪽으로 50 뉴턴으로 비틀 때, 살 하나가 다 받음)", H * 10.0 / zin((18.0 - TREAD_W - 0.6) / 2, Z1 - Z0), X.LIM_P),
            ("사람 추 뒷벽(추를 앞으로 50 뉴턴으로 당길 때, 디딤판 뒷면에 걸리는 다리)", H * (TREAD_W + 0.6) / 8 / slot_back, X.LIM_P),
            ("못 꼬치(추를 50 뉴턴으로 당길 때, 뒷벽과 디딤판 사이에서)", X.skewer(H, Z0 - ZH0, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("못 꼬치 머리(디딤판 앞으로 나온 끝을 50 뉴턴으로 옆으로 밀 때)", X.skewer(H, Z_NAIL1 - Z1, K.SKEWER_D, "외팔"), X.LIM_SK)]


def pull():
    tips = [(P[0] + R_TIP * math.cos(a * DEG), P[1] + R_TIP * math.sin(a * DEG), z) for a in range(0, 360, 15) for z in (Z0, Z1)]
    px = person_outline().exterior.coords
    person = [(P[0] + q.x, P[1] + q.y, Z1) for a in range(0, 360, 30) for q in [rot(Point(*c), a) for c in list(px)[::6]]]
    nail = [(P[0] + p[0], P[1] + p[1], Z_NAIL1) for p in (pol(R_PIN, a) for a in range(0, 360, 30))]
    front = [(P[0] + Q[0], P[1] + Q[1], ZA1), (P[0], P[1], ZA1)]
    return X.anchor_pull(at_c(plate_local()), holes_xy(), {"디딤판": tips, "사람 추": person, "못": nail, "팔": front})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 틀 꼬치는 끝이 판 앞면에서 0.1 mm 밖에 안 나와 받침판과 한 덩어리로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"통과 디딤판": ("P", fat(drum_outline().difference(circ(BORE / 2))), Z1),
            "큰 톱니": ("P", fat(gear_outline().difference(circ(BORE / 2))), ZG1),
            "사람 추": ("P", fat(person_outline()), Z1),
            "못": ("P", fat(circ(K.SKEWER_D / 2, (R_PIN, 0.0))), Z_NAIL1),
            "작은 톱니": ("Q", fat(pinion_outline().difference(circ(PBORE / 2))), ZG1),
            "팔": ("fix", fat(at_c(arm_outline())), ZA1),
            "받침판": ("fix", fat(unary_union([at_c(plate_local()), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])), Z_PL),
            "굴대": ("fix", fat(circ(POST_R, P)), ZA1),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def turn_path():
    def fn(t, e):
        b = -t
        return {"P": (b, P), "Q": (pinion_angle(b), (P[0] + Q[0], P[1] + Q[1]))}
    return X.Path("추를 건 통을 한 바퀴", fn, 0.0, 360.0, "loop", same="통은 굴대를, 작은 톱니는 작은 굴대를 돌 뿐이고 톱니 수로 속도가 정해짐")


def plays():
    g, h = BORE / 2 - POST_R, PBORE / 2 - PPOST_R
    return {"P": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)],
            "Q": [(0.0, h, 0.0), (0.0, -h, 0.0), (0.0, 0.0, h), (0.0, 0.0, -h)]}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(-t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def turn(b, x, y, z):
        q = rot(Point(x, y), b)
        return np.array([P[0] + q.x, P[1] + q.y, z])

    def person_(b):
        return [turn(b, x, y, Z1 + 0.05) for x, y in ((69, 0), (69, -6), (69, 6), (67, 11), (65, 18), (63, 23), (60, 28), (60, -7), (62, 7))]

    def treads_(b):
        return [turn(b, *pol(r, STEP * k), Z1 + 0.05) for k in range(1, N_TREAD) for r in (57.0, 66.0)]

    def gear_(b):
        return [turn(b, *pol(RG - 3.0, a), ZG1 + 0.05) for a in range(0, 360, 20)]

    def pinion_(b):
        a0 = pinion_angle(b)
        return [np.array([P[0] + Q[0] + r * math.cos((a + a0) * DEG), P[1] + Q[1] + r * math.sin((a + a0) * DEG), ZG1 + 0.05]) for r in (7.0, 11.0) for a in range(0, 360, 30)]

    def solids(b):
        return [m for k, m in {**statics(), **movers(b)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((-1.0, 2.2, 5.4), (-0.25, 1.4, 0.15), (0.0, 100.0, 20.0), 50.0)
    return X.seen({"사람 추": person_, "디딤판": treads_, "큰 톱니": gear_, "작은 톱니": pinion_}, solids, [float(v) for v in np.linspace(0.0, -100.0, 6)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    bottom = P[1] - max(math.hypot(*c) for c in person_outline().exterior.coords) - K.BASE_TOP
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판 구멍 둘레 살 2 mm 이상, 도는 것과 바닥판 사이 16 mm 넘게",
             all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_PEG)) and bottom > 16.0 and all(at_c(plate_local()).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy()),
             f"가운데 {H_C}, 받침판 꼬치 {', '.join(H_PEG)}. 디딤판 끝 지름 {2 * R_TIP:g}, 사람 추가 맨 아래를 지날 때 바닥판 위 {bottom:.1f} mm")
    d = drive()
    rows.add("요점: 3시 디딤판에 올린 사람 추의 무게가 통을 시계 방향으로 돌림(돌리는 힘이 마찰의 3배 이상)", d["T"] > 0 and d["ratio"] >= 3.0 and d["imb"] <= 0.1 * d["T"],
             f"추와 못 {d['mh']:.0f} 그램(속이 참), 통 {d['md']:.0f} 그램, 작은 톱니 {d['mp']:.1f} 그램. 돌림힘 {d['T']:.1f}, 두 굴대 마찰(계수 {MU_AX}) {d['fr']:.1f} 뉴턴 mm, {d['ratio']:.1f}배. "
             f"통만의 치우침 {d['imb']:.2f}. 한 번 걸면 약 {d['turn']:.0f}도 돎")
    lo, hi, area = gear_mesh()
    rows.add("톱니: 큰 톱니 24개가 작은 톱니 12개를 거꾸로 두 배 빠르게 돌림, 겹침 없이 늘 헐겁게 물림", area < 0.01 and lo >= 0.3 and hi < 360.0 / Z_P / 2,
             f"모듈 {MOD:g}, 축 사이 {DIST:.1f} mm, 작은 톱니의 헐거운 각 {lo:.1f}에서 {hi:.1f}도, 겹친 넓이 {area:.4f} 제곱 mm")
    g = person_outline()
    others = treads_outline().difference(box(0, -TREAD_W / 2 - 0.1, 90, TREAD_W / 2 + 0.1))
    body = g.difference(person_slot())
    fit = max(rot(body, STEP * k).intersection(treads_outline()).area for k in range(N_TREAD))
    play = next((a for a in np.arange(0.0, 8.0, 0.1) if rot(body, a, (R_PIN, 0.0)).intersection(treads_outline()).area > 0.05), 8.0)
    rows.add("사람 추가 10장 어느 디딤판에도 맞고, 홈 두 살이 못 둘레로 도는 것을 막음", fit < 0.01 and play <= 4.0 and g.intersection(others).area < 0.01,
             f"겹침 최대 {fit:.4f} 제곱 mm, 홈 한쪽 틈 0.3 mm, 못 둘레로 도는 각 {play:.1f}도")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 통과 디딤판(앞면이 평평해 앞면 위는 턱 없는 바닥), 큰 톱니, 작은 톱니, 사람 추, 못, 팔, 받침판, 굴대, 뒤판, 바닥판(틀 꼬치는 받침판에 합침)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴")
    rows.pegs(pull(), len(holes_xy()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(5도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f_, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"통 앞": X.first_stop(m["통"], [S["팔"]], f_), "통 뒤": X.first_stop(m["통"], [S["받침판"]], b_),
            "작은 톱니 앞": X.first_stop(m["작은 톱니"], [S["팔"]], f_), "작은 톱니 뒤": X.first_stop(m["작은 톱니"], [m["통"]], b_),
            "추 앞": X.first_stop(m["사람"], [m["통"]], f_), "추 바깥": X.first_stop(m["사람"], [m["못"]], (1, 0, 0)),
            "추 위": X.first_stop(m["사람"], [m["통"], m["못"]], (0, 1, 0)), "추 아래": X.first_stop(m["사람"], [m["통"], m["못"]], (0, -1, 0))}
    rows.add("안 빠짐: 팔과 받침판이 통을, 팔과 통 앞면이 작은 톱니를, 뒷벽이 추의 앞을, 못이 추의 바깥을 막음", all(w > 0.02 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + f". 팔은 굴대 네모에 {ZA1 - ZA0:.0f} mm, 못은 디딤판 구멍에 {Z_NAIL1 - Z0:.0f} mm 끼워 마찰로 버팀. 추 뒤쪽은 뒤판이 {ZH0:.1f} mm 뒤에 있어 빠지지 않음")
    z = (0, 0, 1)
    arm_unit = [("팔", S["팔"], z, 30)]
    order = [("받침판", S["받침판"], z, 30), *((f"틀 꼬치 {h_}", S[f"틀 꼬치 {h_}"], z, 30) for h_ in H_PEG),
             ("통", m["통"], z, 50), ("작은 톱니", m["작은 톱니"], z, 30), *arm_unit]
    od = X.assembly([S["뒤판"], S["바닥판"]], order)
    cur = [S["뒤판"], S["바닥판"], S["받침판"], S["팔"], m["통"], m["작은 톱니"]]
    od.append(("추를 바깥에서 끼움", X.slide_in(m["사람"], cur, (1, 0, 0), 15.0)))
    od.append(("못을 앞에서 꽂음", X.slide_in(m["못"], cur + [m["사람"]], z, 30.0)))
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG >= Z_PL and Z_NAIL1 - Z1 >= 5.0 and Z_NAIL1 <= 40)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞으로 나온 꼬치 40 mm 이내, 못 머리가 디딤판 앞으로 5 mm 넘게 나옴", ok_len,
             f"{CUT_TXT}. 못 앞 끝 {Z_NAIL1:g}, 못은 {Z_NAIL1 - Z1:.1f} mm 나와 손으로 뽑음")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치(?: 못)? (\d+)개", t_):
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
COL = {"판": ("#b9916a", "#6b4f2a"), "통": ("#8a5a34", "#4a2e16"), "톱니": ("#eab308", "#854d0e"),
       "작은": ("#fde047", "#854d0e"), "팔": ("#cbd5e1", "#475569"), "사람": ("#93c5fd", "#1e3a8a")}


def front(b):
    """앞에서 본 모양(세계 좌표)"""
    mv = lambda g: at_c(rot(g, b))                                             # noqa: E731
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    pin = affinity.translate(rot(pinion_outline().difference(circ(PBORE / 2)), pinion_angle(b)), P[0] + Q[0], P[1] + Q[1])
    return {"판": at_c(plate_local()).difference(holes), "통": mv(drum_outline().difference(unary_union([nail_holes(), circ(BORE / 2)]))), "톱니": mv(gear_outline().difference(circ(BORE / 2))),
            "작은": pin, "팔": at_c(arm_plan()), "사람": mv(person_outline().difference(unary_union([face_eng(), person_slot()]))),
            "못": mv(circ(K.SKEWER_D / 2, (R_PIN, 0.0)))}


def draw_front(f, g):
    f.path(g["통"], *COL["통"], 1.0, 1.0)
    f.path(g["톱니"], *COL["톱니"], 0.9, 1.0)
    f.path(g["작은"], *COL["작은"], 0.9, 1.0)
    f.path(g["팔"], *COL["팔"], 1.0, 0.9)


def draw_assembly():
    f = K.Fig(1660, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "3시 쪽 디딤판에 사람 추를 걸면 통은 시계 방향으로, 작은 톱니는 반대쪽으로 두 배 빠르게 돌아요", "s", "start", px=True)
    s = 4.0
    f.at(600, 850, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, g1 = front(ASM), front(-90.0)
    f.path(g["판"], *COL["판"], 1.0, 0.9)
    draw_front(f, g)
    f.path(g1["사람"], "none", "#1e3a8a", 1.0, 0.6)
    f.path(g["사람"], *COL["사람"], 1.2, 1.0)
    f.path(g["못"], "#c8a165", "#6b4f2a", 1.0)
    f.path(square(SQ, P), "#c79a6b", "#7a4f22", 1.0)
    f.arc_arrow(P[0], P[1], R_TIP + 7, 75, 40)
    qx, qy = P[0] + Q[0], P[1] + Q[1]
    f.arc_arrow(qx, qy, 20, 160, 230)
    for h in H_PEG:
        f.text(*K.hole(h), h, "hn", "middle")
    f.label(P[0] + 68, P[1] + 20, 122, 170, "사람 추", "start")
    f.label(P[0] + R_PIN, P[1], 122, 122, "못(손으로 꽂고 뺌)", "start")
    q = pol(R_TIP - 3, -30)
    f.label(P[0] + q[0], P[1] + q[1], 122, 66, "디딤판", "start")
    f.label(P[0] + 36, P[1] - 62, 122, 28, "흐린 선: 내려간 뒤", "start")
    q = pol(RG - 2, 100)
    f.label(P[0] + q[0], P[1] + q[1], -122, 185, "큰 톱니바퀴", "end")
    q = pol(48, 155)
    f.label(P[0] + q[0], P[1] + q[1], -122, 148, "통", "end")
    f.label(P[0] - 3, P[1] + 3, -122, 122, f"굴대 네모 끝({H_C})", "end")
    f.label(P[0] + Q[0] * 0.5, P[1] + Q[1] * 0.5 + 3, -122, 96, "팔", "end")
    f.label(qx - 8, qy, -122, 68, "작은 톱니바퀴", "end")
    f.text(1270, 90, "옆에서 본 가운데(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 6.0, 1300, 210
    fig_x = lambda z: x0 + (z + 6) * k                                          # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 72), (0, Z_PL, "받침판", 80), (Z0, Z1, "통", 58), (ZG0, ZG1, "톱니", 40), (ZA0, ZA1, "팔", 30))):
        f.raw(f'<rect x="{fig_x(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fig_x((a + b) / 2):.1f}" y="{y + 100 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"큰 톱니 {Z_G}개, 작은 톱니 {Z_P}개", f"디딤판 {N_TREAD}장, {STEP:.0f}도마다", f"꼬치: {CUT_TXT}", "사람 추의 무게로만 돌아요(모터 없음)")):
        f.text(1270, 370 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1060)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"drum": (330, 320, 3.0), "person": (800, 300, 6.0), "pinion": (1150, 300, 6.0), "base": (330, 790, 2.4), "arm": (850, 790, 5.0)}
    more = {"drum": [f"디딤판 끝 지름 {2 * R_TIP:g}, 큰 톱니 {Z_G}개, 가운데 구멍 {BORE:g}"], "person": [f"두께 {Z1 - ZH0:g}, 홈 폭 {TREAD_W + 0.6:g}"],
            "pinion": [f"톱니 {Z_P}개, 구멍 {PBORE:g}"], "base": [f"판 {Z_PL:g}, 굴대 지름 {2 * POST_R:g}, 네모 {SQ:g}"],
            "arm": [f"구멍에서 작은 굴대 {DIST:.1f}, 네모 구멍 {SQ_HOLE:.2f}"]}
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
    K.notes(g, 1010, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "다섯 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    base = [q["판"]]
    wheel = [q["통"], q["톱니"]]
    armg = [q["작은"], q["팔"]]
    qx, qy = P[0] + Q[0], P[1] + Q[1]
    person = [q["사람"], q["못"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=base, sk=H_PEG[:6]),
        dict(cap=T[2], old=base, sk=H_PEG[6:], sk_old=H_PEG[:6]),
        dict(cap=T[3], new=wheel, old=base),
        dict(cap=T[4], new=armg, old=[*base, *wheel]),
        dict(cap=T[5], new=person, old=[*base, *wheel, *armg], spin=[(P[0], P[1], R_TIP + 6, 80, 45), (qx, qy, 20, 160, 230)]),
        dict(cap=T[6], old=[*base, *wheel, *armg], new=person, spin=[(P[0], P[1], R_TIP + 6, -70, -15)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "S"), rows=(1, 15), per_row=4, pw=360,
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
        dict(text=T[1], add=[pr("base", S["받침판"]), *(sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG[:6])]),
        dict(text=T[2], add=[sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG[6:]]),
        dict(text=T[3], add=[pr("drum", m["통"])]),
        dict(text=T[4], add=[pr("pinion", m["작은 톱니"]), pr("arm", S["팔"])]),
        dict(text=T[5], add=[pr("person", m["사람"]), sk_(SK_NAIL, "디딤판", m["못"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
