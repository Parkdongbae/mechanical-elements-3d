# 007 풀리 3개와 베벨 기어로 정회전·정지·역회전 (구멍판·출력만으로)
# 따라 만든 3D 모델: src/mm507/models/m007.ts, 설계표: docs/mm507-sheets/007.md
#
# 한 축(꼬치 S, 뒤판 K3 에서 앞으로) 위에 풀리 3개(뒤 풀리 = 역회전 · 가운데 = 헐거운 풀리 · 앞 풀리 = 정회전)와
# 마주 보는 베벨 기어 A(맨 앞)·B(뒤)가 있고, 둘 사이에 베벨 기어 C(오른쪽, 축이 가로)가 둘 다와 맞물려요.
#   앞 풀리 → B 가 돎(몸 B = 앞 풀리 + B + 긴 슬리브, 한 몸)  → C 가 한쪽(정회전)
#   뒤 풀리 → A 가 돎(몸 a = 뒤 풀리 + 굴대관, A 는 굴대관 끝 두 면 깎음에 끼움) → C 가 반대쪽(역회전)
#   가운데 풀리는 굴대관 위에서 헐겁게 돌기만 해요 → C 정지.
# 위에 구동 풀리 U(크랭크 손잡이)가 있고, 고무줄 벨트 하나를 손으로 세 풀리 사이에서 옮겨요(3D 모델의 벨트 옮기개 대신).
#
# 좌표: x 오른쪽, y 위, z = 뒤판 앞면에서 앞으로. 꼬치 S 는 (0, 40) 에서 z 방향. 층(앞뒤 z):
#   뒤 풀리 0.4~6.4 · 가운데 6.8~12.8 · 앞 풀리 13.2~19.2 · 목 19.2~22 · B 이 22~25 · 슬리브 ~44.6 · A 이 45~48 · 고리 48.4~50.4
#   맞물림 꼭짓점 O = z 35 (바닥 구멍 N·M 줄의 앞뒤 z 20 → 35 와 같아요).
# 조립 순서가 맞물림 때문에 정해져요: B 몸(뒤) → C(오른쪽에서, 축 쪽으로) → A(앞에서). 기어는 자기 축 방향으로
#   '꼭짓점에서 먼 쪽'에서만 끼워져요(check 에서 지나가는 길도 확인해요).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 7
NAME = "풀리 3개와 베벨 기어"
MODEL = "m007"

# ── 3D 모델 값(×50 mm) ──
MODEL_TEETH, MODEL_R = 20, 0.3 * K.UNIT          # 잇수 20, 피치 반지름 15 mm
MODEL_PULLEY_R = 0.36 * K.UNIT                   # 18 mm
MODEL_PULLEY_W = 0.2 * K.UNIT                    # 10 mm
MODEL_AXIS = (-1.125 * K.UNIT, 0.95 * K.UNIT)    # 꼭짓점 (−56.25, 47.5)

# ── 구멍 자리 ──
SH_NAME, U_NAME = "K3", "K8"
LEG_NAMES = ("바닥 M2", "바닥 M4")
SX, SY = K.hole(SH_NAME)                          # (0, 40)
UX, UY = K.hole(U_NAME)                           # (0, 90)
LEGS = [K.hole(n) for n in LEG_NAMES]             # (x, 바닥 z) → 조립 z = 바닥 z + 15
LEG_X = LEGS[0][0]                                # 20
LEG_Z = [p[1] + 15.0 for p in LEGS]               # 25, 45

# ── 베벨 기어(마이터 1:1) ──
NT, R = 12, 13.0                                  # 잇수 12, 피치 반지름 13 (모델은 20개·15 mm)
M = 2 * R / NT
FW = 3.0                                          # 이 폭(축 방향)
ALPHA, ADD, DED, BL = 27.0, 0.707 * M, 0.95 * M, 0.6
ZO = 35.0                                         # 꼭짓점 z
ZB, ZA = ZO - R, ZO + R                           # B·A 의 이 큰 쪽 평면 z (22, 48)
SC = 1 - FW / R

# ── 굴대·풀리 ──
TURN_R = K.TURN_D / 2
TUBE_R = 5.7                                      # 굴대관 바깥 반지름
FLAT_H = TURN_R + 2.1                             # 끝 두 면 깎음(꼬치 구멍 둘레 살 2.1)
KEY_FIT = K.FIT_D - K.SKEWER_D                    # 두 면 깎음 구멍 여유(지름)
SLV_R = TUBE_R + 0.2                              # 슬리브·헐거운 풀리 구멍 반지름(한쪽 0.2)
PW = 6.0                                          # 풀리 한 개 두께
PR, PG = 16.0, 14.0                               # 풀리 바깥·홈 바닥 반지름(홈 깊이 2)
FL, SLOPE = 1.0, 1.0                              # 홈 둘레 테 두께, 홈 비탈 가로 길이
Z_F2 = (0.4, 6.4)
Z_L = (6.8, 12.8)
Z_F1 = (13.2, 19.2)
Z_NECK = 20.1
SLV_R_OUT = SLV_R + 2.2                           # 슬리브 바깥 8.1
Z_SLV1 = 44.6                                     # 슬리브 앞끝(A 뒷면 45.0 에서 0.4 뒤)
Z_TUBE1 = 47.6                                    # 굴대관 앞끝
Z_KEY0 = 44.6                                     # 굴대관 두 면 깎음 시작
Z_RING_S = (48.4, 50.4)

# ── C 와 받침 ──
AXLE_D = 6.0                                      # C 굴대(한 몸) 지름
AXLE_HOLE = AXLE_D + 0.4                          # 받침 구멍(한쪽 0.2)
AX_FLAT = 2.4                                     # 굴대 끝 두 면 깎음 반폭
HUB_R, HUB_L = 7.0, 1.6
X_C = R                                           # C 큰 쪽 평면 x = 13
X_PLK = (15.0, 26.0)                              # 받침 x 범위
X_PTR = (26.4, 29.4)                              # 가리키개
PL_Z = (20.0, 50.0)
PL_Y = (8.4, 49.0)
BEAM_Y = (31.0, 49.0)
PIL_W = 10.0

# ── 구동 풀리 U + 크랭크 ──
U_R, U_RIM_IN = 15.0, 12.0
U_Z = (0.4, 19.6)
U_WEB = 4.0
U_HUB_Z1 = 25.0
ARM_Z = (20.0, 25.0)
ARM_L, PAD_R, ARM_W = 19.0, 9.0, 14.0             # 손잡이 구멍은 축에서 19 mm(규칙: 18 mm 이상)
HANDLE_LEN = 30
Z_RING_U = (25.4, 27.4)
BOARD_T = K.BOARD_T


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    """(반지름, z) 다각형을 z 축 둘레로 돌린 입체"""
    p = np.array(pts, float)
    area = 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    if area < 0:
        p = p[::-1]
    return mf.Manifold.revolve(mf.CrossSection([p], mf.FillRule.EvenOdd), seg)


def cyl(r, z0, z1, seg=16):
    return K.prism(Point(0, 0).buffer(r, seg), z0, z1)


def pulley(z0, hole_r):
    z1 = z0 + PW
    return rev([(hole_r, z0), (PR, z0), (PR, z0 + FL), (PG, z0 + FL + SLOPE), (PG, z1 - FL - SLOPE),
                (PR, z1 - FL), (PR, z1), (hole_r, z1)])


def key_shape(r, h):
    """두 면 깎은 원: 반지름 r, 평면 사이 반폭 h (평면은 x 방향)"""
    return Point(0, 0).buffer(r, 64).intersection(box(-h, -r - 1, h, r + 1))


def sh(m, x=SX, y=SY):
    return m.translate((x, y, 0.0))


@lru_cache(None)
def _profile():
    return K.CM.involute_gear(NT, M, alpha=ALPHA, s=math.pi * M / 2 - BL, ra=R + ADD, rf=R - DED)


def gear_local(rot=0.0):
    """베벨 기어: 축 = z, 큰 쪽 평면 z=0, 이는 +z 쪽, 꼭짓점 (0,0,R). 이 모양을 꼭짓점 쪽으로 줄여 뽑은 입체"""
    g = affinity.rotate(_profile(), rot, origin=(0, 0))
    return K.CM.cross_section(g).extrude(FW, 0, 0.0, (SC, SC))


PH_A = PH_B = 15.0                                # 맞물림 위상(반 피치) — check 에서 확인
PH_C = 0.0


# ═════════════════ 부품(조립 좌표, 꼬치 S 가 z 축에 오게) ═════════════════
def a_body():
    """뒤 풀리 + 굴대관(한 몸). 앞끝은 두 면 깎음(A 가 끼는 곳)"""
    m = pulley(Z_F2[0], TURN_R) + rev([(TURN_R, Z_F2[1] - 0.1), (TUBE_R, Z_F2[1] - 0.1), (TUBE_R, Z_TUBE1), (TURN_R, Z_TUBE1)])
    cut = box(-20, -20, -FLAT_H, 20).union(box(FLAT_H, -20, 20, 20)) if False else None
    for sg in (-1, 1):
        x0, x1 = (FLAT_H, 20) if sg > 0 else (-20, -FLAT_H)
        m = m - K.prism(box(x0, -20, x1, 20), Z_KEY0, Z_TUBE1 + 1)
    return m


def loose_pulley():
    return pulley(Z_L[0], SLV_R)


def b_body():
    """앞 풀리 + 목 + 베벨 B + 긴 슬리브(한 몸)"""
    root = R - DED
    m = pulley(Z_F1[0], 1.0)
    m = m + rev([(1.0, Z_F1[1] - 0.1), (9.0, Z_F1[1] - 0.1), (9.0, Z_NECK), (root - 0.05, ZB), (1.0, ZB)])
    m = m + gear_local(PH_B).translate((0, 0, ZB))
    m = m + rev([(1.0, ZB + FW - 0.1), (SLV_R_OUT, ZB + FW - 0.1), (SLV_R_OUT, Z_SLV1), (1.0, Z_SLV1)])
    return m - cyl(SLV_R, Z_F1[0] - 1, Z_SLV1 + 1)


def a_hole():
    return key_shape(TUBE_R + KEY_FIT / 2, FLAT_H + KEY_FIT / 2)


def gear_a_local():
    """A(뽑는 자세 = 큰 쪽 면이 바닥): 가운데에 두 면 깎은 구멍"""
    return gear_local(PH_A) - K.prism(a_hole(), -1, FW + 1)


def gear_a():
    return gear_a_local().rotate((180, 0, 0)).translate((0, 0, ZA))


# C 는 지역 좌표(축 z', 큰 쪽 평면 z'=0, 이는 +z', 굴대는 −z')에서 만들고, x = X_C − z', y = y', z = ZO + x' 로 옮겨요.
C_AX_END = X_PTR[1] - X_C                         # 굴대 끝(지역 −z' 길이) 16.4


def c_local():
    m = gear_local(PH_C)
    m = m + K.prism(Point(0, 0).buffer(HUB_R, 64), -HUB_L, 0.01)
    m = m + K.prism(Point(0, 0).buffer(AXLE_D / 2, 48), -C_AX_END, -HUB_L + 0.01)
    flat0 = X_PLK[1] - X_C                        # 두 면 깎음 시작(받침 앞면)
    for sg in (-1, 1):
        x0, x1 = (AX_FLAT, 10) if sg > 0 else (-10, -AX_FLAT)
        m = m - K.prism(box(x0, -10, x1, 10), -C_AX_END - 1, -flat0)
    return m


def to_c(m):
    """지역(z' 축) → 조립(축이 x) : x = X_C − z', y = y', z = ZO + x'"""
    return m.rotate((0, -90, 0)).translate((X_C, 0, ZO))


def c_body():
    return to_c(c_local())


def ptr_plan():
    disc = Point(0, 0).buffer(12.0, 64)
    arrow = Polygon([(8, 6.0), (19.0, 0), (8, -6.0)])
    g = unary_union([disc, arrow])
    return g.difference(key_shape(AXLE_D / 2 + KEY_FIT / 2, AX_FLAT + KEY_FIT / 2))


def pointer_local():
    z0, z1 = -(X_PTR[1] - X_C), -(X_PTR[0] - X_C)
    return K.prism(ptr_plan(), z0, z1)


def pointer_body():
    return to_c(pointer_local())


def plank_body():
    """C 받침: 다리 구멍(꼬치 둘, 위아래로) 사이에 가로 구멍(C 굴대). 조립 좌표(절대 y·z, x 는 꼬치 S 와 같은 기준)"""
    x0, x1 = X_PLK
    pil = [box(PL_Z[0], PL_Y[0], PL_Z[0] + PIL_W, PL_Y[1]), box(PL_Z[1] - PIL_W, PL_Y[0], PL_Z[1], PL_Y[1]),
           box(PL_Z[0], BEAM_Y[0], PL_Z[1], BEAM_Y[1])]
    shape = unary_union(pil)                      # (z, y) 평면
    m = K.prism(shape, x0, x1)                    # (z, y, x)
    # 지금 좌표는 (z, y, x) → (x, y, z) 로 바꿈: 열 순서 바꾸는 행렬
    m = m.transform([[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])
    ax = K.prism(Point(0, 0).buffer(AXLE_HOLE / 2, 48), x0 - 1, x1 + 1).transform([[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])
    # prism 은 z 방향으로 뽑으므로 위 변환으로 x 방향 구멍, 위치는 (y=SY, z=ZO)
    ax = ax.translate((0, SY, ZO))
    m = m - ax
    for lz in LEG_Z:
        leg = K.prism(Point(LEG_X, lz).buffer(K.FIT_D / 2, 48), PL_Y[0] - 1, PL_Y[1] + 1)   # z 가 높이로 뽑힘
        leg = leg.transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])                      # (x, z, y) → (x, y, z)
        m = m - leg
    return m


# ── 구동 풀리 U (축 z, 자기 중심) ──
def u_body():
    z0, z1 = U_Z
    m = rev([(1.0, z0), (16.5, z0), (16.5, z0 + 1.0), (U_R, z0 + 1.0), (U_R, z1 - 1.5), (16.5, z1), (U_RIM_IN, z1),
             (U_RIM_IN, z0 + U_WEB), (TUBE_R, z0 + U_WEB), (TUBE_R, U_HUB_Z1), (1.0, U_HUB_Z1)])
    for sg in (-1, 1):
        x0, x1 = (FLAT_H, 20) if sg > 0 else (-20, -FLAT_H)
        m = m - K.prism(box(x0, -20, x1, 20), ARM_Z[0], U_HUB_Z1 + 1)
    return m - cyl(TURN_R, U_Z[0] - 1, U_HUB_Z1 + 1, 48)


def arm_plan():
    g = LineString([(0, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, 0).buffer(PAD_R, 48), Point(ARM_L, 0).buffer(PAD_R, 48)])
    return g.difference(a_hole()).difference(K.fit_hole(ARM_L, 0))


def arm_solid():
    return K.prism(arm_plan(), 0, ARM_Z[1] - ARM_Z[0])


def arm_body(deg=0.0):
    return arm_solid().rotate((0, 0, deg)).translate((0, 0, ARM_Z[0]))


def ring_solid(z0, t, x=0.0, y=0.0, axis="z"):
    r = K.prism(Point(0, 0).buffer(K.RING_OD / 2, 48), 0, t) - K.prism(Point(0, 0).buffer(K.RING_D / 2, 48), -1, t + 1)
    return r.translate((0, 0, z0))


def sk(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


# ── 뽑는 자세(바닥 z=0) ──
def p_abody():
    return a_body().translate((0, 0, -Z_F2[0]))


def p_gear_a():
    return gear_a_local()


def p_loose():
    return loose_pulley().translate((0, 0, -Z_L[0]))


def p_bbody():
    return b_body().translate((0, 0, -Z_F1[0]))


def p_c():
    return c_local().rotate((180, 0, 0)).translate((0, 0, FW))


def p_pointer():
    return pointer_local().translate((0, 0, C_AX_END - (X_PTR[0] - X_C) + (X_PTR[0] - X_C) - (X_PTR[0] - X_C) + 0.0)) if False else \
        K.prism(ptr_plan(), 0, X_PTR[1] - X_PTR[0])


def p_plank():
    """서 있는 모양 그대로(다리 구멍이 위아래): 조립 (x, y, z) → 뽑는 자세 (x, −z, y−8.4)"""
    m = plank_body().rotate((90, 0, 0))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def p_umain():
    return u_body().translate((0, 0, -U_Z[0]))


def p_arm():
    return arm_solid()


PARTS = [
    dict(file="007-body-a.stl", label="뒤 풀리(역회전) + 굴대관(한 몸)", count=1, make=p_abody, pose="뒤 풀리 바닥면이 아래로, 굴대관이 위로 서게 뽑아요"),
    dict(file="007-gear-a.stl", label="베벨 기어 A(가운데 두 면 깎은 구멍)", count=1, make=p_gear_a, pose="큰 쪽 평평한 면이 아래로 가게 뽑아요(서포트 없음)"),
    dict(file="007-loose.stl", label="가운데 헐거운 풀리", count=1, make=p_loose, pose="납작하게 놓고 뽑아요"),
    dict(file="007-body-b.stl", label="앞 풀리(정회전) + 베벨 B + 긴 슬리브(한 몸)", count=1, make=p_bbody,
         pose="앞 풀리 바닥면이 아래로, 슬리브가 위로 서게 놓고 서포트를 켜서 뽑아요(B 기어 이의 큰 쪽 가장자리 아래에 생겨요)"),
    dict(file="007-gear-c.stl", label="베벨 기어 C + 굴대(한 몸)", count=1, make=p_c, pose="이 쪽 뾰족한 끝이 아래, 굴대가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="007-pointer.stl", label="가리키개(화살표 판)", count=1, make=p_pointer, pose="납작하게 놓고 뽑아요"),
    dict(file="007-plank.stl", label="C 받침(다리 구멍 2 + 가로 구멍)", count=1, make=p_plank, pose="서 있는 모양 그대로 뽑아요(가운데 창 위는 걸쳐 짓기)"),
    dict(file="007-drive.stl", label="구동 풀리 U(드럼)", count=1, make=p_umain, pose="뒤판 쪽 바닥이 아래, 허브가 위로 오게 뽑아요"),
    dict(file="007-arm.stl", label="크랭크 날개(손잡이 꼬치 구멍)", count=1, make=p_arm, pose="납작하게 놓고 뽑아요"),
]

SKEWERS = [
    dict(len=60, count=1, use="풀리·기어 축 S (뒤로 2 mm 나오게 꽂아요)", at=[SH_NAME]),
    dict(len=40, count=1, use="구동 풀리 U 축 (뒤로 2 mm 나오게)", at=[U_NAME]),
    dict(len=45, count=2, use="C 받침 다리(바닥판에 세워요)", at=list(LEG_NAMES)),
    dict(len=HANDLE_LEN, count=1, use="크랭크 손잡이(날개 끝 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = [("고무줄(가늘고 납작한 것, 둘레 약 15 cm)", "1개")]


GUIDE = dict(
    principle="위의 구동 풀리 U 를 손잡이로 돌리면 고무줄 벨트가 아래 풀리를 돌려요. 아래에는 풀리 3개가 나란히 있어요. "
              "앞 풀리는 베벨 기어 B 와 한 몸이고, 뒤 풀리는 베벨 기어 A 와 굴대관으로 이어져 있어요. A 와 B 는 서로 마주 보고, 그 사이에서 오른쪽의 베벨 기어 C 가 둘과 맞물려요. "
              "벨트가 앞 풀리에 있으면 B 가 돌고 C 는 한쪽으로(정회전), 뒤 풀리에 있으면 A 가 돌고 C 는 반대쪽으로(역회전), 가운데 헐거운 풀리에 있으면 헐거운 풀리만 돌고 C 는 서요(정지). "
              "A 와 B 는 마주 보고 있어서 같은 방향으로 돌아도 C 가 받는 방향이 반대라서 그래요.",
    steps=[
        "꼬치 60 mm 한 개를 뒤판 K3 구멍에 앞에서 꽂아요. 뒤로 2 mm 나오게 꾹 눌러요.",
        "뒤 풀리 + 굴대관을 꼬치에 끼워요(풀리 쪽이 뒤판 가까이). 이어서 가운데 헐거운 풀리를 굴대관에 끼워요. 헐거운 풀리는 가볍게 돌아야 해요.",
        "앞 풀리 + 베벨 B + 슬리브(한 몸)를 굴대관에 끼워 뒤로 밀어요. 슬리브 끝이 굴대관 끝 가까이 와요. 풀리 세 개가 나란히 붙어야 해요.",
        "베벨 C 를 오른쪽에서 B 쪽으로 끼워요. C 의 이가 B 의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 굴대는 오른쪽으로 나와요.",
        "베벨 A 를 앞에서 굴대관 끝의 두 면 깎은 곳에 끼워요. A 의 이가 C 의 이와 맞물리게 돌려 가며 밀어요. A 앞면에 닿으면 꼬치 앞에 고리(2 mm) 1개를 끼워요.",
        "바닥 구멍 M2, M4 에 꼬치 45 mm 두 개를 세워요. C 받침을 오른쪽에서 C 굴대에 끼운 뒤, 받침의 다리 구멍 두 개가 두 꼬치에 들어가게 눌러요. 이어서 가리키개를 굴대 끝에 끼워요.",
        "뒤판 K8 구멍에 꼬치 40 mm 를 꽂고(뒤로 2 mm), 구동 풀리 U 를 끼워요. U 앞쪽 허브 끝에 크랭크 날개를 끼우고, 앞에 고리(2 mm) 1개를 끼워요. 날개 끝 구멍에 꼬치 30 mm 를 꽂아 손잡이로 써요.",
        "고무줄을 U 와 앞 풀리에 걸고 손잡이를 돌려 보세요. 가리키개 방향을 보고, 고무줄을 가운데 풀리, 뒤 풀리로 손으로 옮겨 가며 비교해요.",
    ],
    ask=["벨트를 앞 풀리에서 뒤 풀리로 옮기면 손잡이는 같은 방향으로 도는데 가리키개는 왜 반대로 돌까요?",
         "벨트가 가운데 풀리에 있을 때 C 가 서는 까닭은 뭘까요? 헐거운 풀리가 굴대관에 고정되어 있다면 어떻게 될까요?"],
    simplify=[
        "베벨 기어: 모델은 잇수 20·피치 반지름 15 mm 인데, 여기서는 잇수 12·피치 반지름 13 mm 로 줄였어요(꼭짓점 한 점에서 만나는 45° 마이터 1:1 인 건 같아요). 이 모양은 꼭짓점 쪽으로 줄어드는 단순 근사이고, 맞물림은 계산으로 확인했어요.",
        "축 방향: 모델은 풀리 축이 뒤판과 나란한 가로 방향이고 C 가 위로 서 있어요. 구멍판은 꼬치가 뒤판에서 앞으로 나오므로 풀리·기어 축을 앞뒤 방향으로 돌렸고, C 는 오른쪽에 가로로 두었어요(위에서 끼울 수 없어서 오른쪽에서 끼워요). 가리키개는 C 굴대 끝에 있어요.",
        "풀리: 모델은 반지름 18 mm·폭 10 mm 인데, 여기서는 반지름 16 mm·폭 6 mm 이고 홈(깊이 2 mm)을 팠어요. 구동 풀리도 반지름 15 mm 예요. 모델의 구동 풀리는 폭 0.66 인데 여기는 세 풀리 폭에 맞춘 드럼이에요.",
        "축 자리: 꼬치 S 는 모델 꼭짓점(−56, 47.5)이 아니라 구멍판의 K3(0, 40), 구동 풀리는 K8(0, 90), 꼭짓점 높이는 40 mm 로 옮겼어요(구멍 격자에 맞춤, 모델과 풀리 높이 차 47.5→40 = 7.5 mm).",
        "속 빈 축 b 는 굴대관(뒤 풀리와 한 몸) 바깥에 끼운 슬리브로 바꿨어요(앞 풀리 + B + 슬리브 한 몸). 굴대와 슬리브 틈은 한쪽 0.2 mm 예요. 헐거운 풀리도 같은 굴대관 위에서 돌아요.",
        "벨트 옮기개(포크)는 없어요. 고무줄을 손으로 풀리 사이에서 옮겨요. 풀리 홈 깊이는 2 mm 이고, 구동 풀리와 풀리 사이 50 mm, 고무줄은 늘어나 약 191 mm 가 돼요.",
        "구동 풀리는 크랭크 손잡이(날개 끝 꼬치, 축에서 19 mm)로 손으로 돌려요. 모델은 위 풀리가 저절로 일정하게 돌아요.",
        "A 는 굴대관 끝에 두 면 깎음으로 물려 같이 돌아요. C 와 풀리 세 개의 굴대는 한 몸 굴대 + 꼬치 구멍으로 하고, 꼬치로는 힘을 전하지 않아요.",
    ],
    note="앞 풀리 + B + 슬리브는 B 기어 이의 큰 쪽 가장자리 아래에만 서포트를 켜 주세요. 베벨 기어 이는 얇아요(끝 0.9 mm 안쪽). 벽 3겹, 채움 20% 이상을 권해요. "
         "C·A·풀리 구멍은 꼭 끼면 사포나 칼로 살짝 다듬어요. 고무줄이 헛돌면 고무줄을 더 팽팽한(짧은) 것으로 바꿔요.",
)


# ═════════════════ 조립 입체(검사·그림·steps3d 공용, 절대 좌표) ═════════════════
def abs_parts(th=0.0):
    """th = A 가 도는 각(도). B 는 −th, C 는 −th(x 둘레)로 돌려 맞물림 상태를 만든다"""
    def rz(m, a):
        return m.rotate((0, 0, a))
    A = rz(gear_a(), th)
    Bb = rz(b_body(), -th)
    Cc = to_c(c_local().rotate((0, 0, 0))).translate((0, 0, -ZO)).rotate((-th, 0, 0)).translate((0, 0, ZO))
    Pp = to_c(pointer_local()).translate((0, 0, -ZO)).rotate((-th, 0, 0)).translate((0, 0, ZO))
    return dict(A=A, B=Bb, C=Cc, P=Pp)


def static_parts():
    d = dict(abody=sh(a_body()), L=sh(loose_pulley()), plank=plank_body(), U=u_body().translate((UX, UY, 0)),
             arm=arm_body(0.0).translate((UX, UY, 0)))
    d["ringS"] = sh(ring_solid(Z_RING_S[0], 2.0))
    d["ringU"] = ring_solid(Z_RING_U[0], 2.0).translate((UX, UY, 0))
    return d


def all_solids(th=0.0):
    d = static_parts()
    for k, v in abs_parts(th).items():
        d[k] = sh(v) if k in ("A", "B") else v.translate((SX, SY, 0)) if False else v
    return d


# C·가리키개·받침은 이미 절대 좌표(y 는 S 와 같은 높이)이므로 y 를 SY 로 옮긴다
def world(th=0.0):
    ap = abs_parts(th)
    d = static_parts()
    d["A"] = sh(ap["A"])
    d["B"] = sh(ap["B"])
    d["C"] = ap["C"].translate((SX, SY, 0))
    d["P"] = ap["P"].translate((SX, SY, 0))
    return d


# plank_body 는 y 를 절대값으로 만들었으므로 SX 이동만(받침 x 는 S 와 같은 기준 → 절대 x = SX + x)
def plank_abs():
    return plank_body().translate((SX, 0, 0))


# ═════════════════ 그림 ═════════════════
def _poly_side(z0, z1, r0, r1):
    """옆모습에서 z 구간 [z0,z1] 에서 반지름이 r0 → r1 로 변하는 모양(S 높이 중심)"""
    return Polygon([(z0, SY - r0), (z1, SY - r1), (z1, SY + r1), (z0, SY + r0)])


def draw():
    out = []
    f = K.Fig(1000, 900)
    f.text(180, 30, f"{NO:03d} {NAME} — 옆에서 본 모습(왼쪽 = 뒤판, 오른쪽 = 앞)", "h", "start", px=True)
    f.text(180, 52, "빨강·회색·파랑 점선 = 고무줄이 걸리는 세 자리(뒤·가운데·앞 풀리)", "s", "start", px=True)
    sc = 5.6
    f.at(150, 840, sc)
    # 뒤판·바닥판
    f.path(box(-BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-30, 0, 70, K.BASE_T), "#d9b98a", "#9a7b4f", 1.0)
    # 구동 풀리 U 와 크랭크
    f.printed(box(U_Z[0], UY - U_R, U_Z[1], UY + U_R), 0.9)
    f.printed(box(U_Z[0], UY - 5.7, U_HUB_Z1, UY + 5.7), 0.9)
    f.printed(box(ARM_Z[0], UY - 7, ARM_Z[1], UY + 7), 0.55, "hp2")
    f.path(box(Z_RING_U[0], UY - 5, Z_RING_U[1], UY + 5), "#dbe3ec", "#64748b", 0.9)
    f.skewer_side(0, UY - 0, UY + 0.01) if False else None
    f.path(box(-8, UY - 1.2, Z_RING_U[1] + 4, UY + 1.2), "#d9b47a", "#6b4f2a", 0.8)
    # 풀리 3개
    for (z0, z1), nm in ((Z_F2, "뒤 풀리(역회전)"), (Z_L, "헐거운 풀리(정지)"), (Z_F1, "앞 풀리(정회전)")):
        f.printed(box(z0, SY - PR, z1, SY + PR), 0.95)
        f.path(box(z0 + FL, SY + PG, z1 - FL, SY + PR + 0.01), "#fff", "none", 0)
    # 고무줄 벨트 3자리
    for (z0, z1), col in ((Z_F2, "#dc2626"), (Z_L, "#64748b"), (Z_F1, "#1d4ed8")):
        zc = (z0 + z1) / 2
        f.line(zc, UY + U_R - 0.5, zc, SY + PG + 0.5, "dim", False, False, ' style="stroke:%s;stroke-width:1.6;stroke-dasharray:4 3"' % col)
        f.line(zc, UY - U_R + 0.5, zc, SY - PG - 0.5, "dim", False, False, ' style="stroke:%s;stroke-width:1.6;stroke-dasharray:4 3"' % col)
    # 굴대관·슬리브·베벨
    f.printed(box(Z_F2[1], SY - TUBE_R, Z_TUBE1, SY + TUBE_R), 0.9)
    f.printed(box(Z_F1[1], SY - 9.0, Z_NECK, SY + 9.0), 0.95)
    f.printed(Polygon([(ZB, SY - R - ADD), (ZB + FW, SY - R * SC), (ZB + FW, SY + R * SC), (ZB, SY + R + ADD)]), 1.0)
    f.printed(box(ZB + FW, SY - SLV_R_OUT, Z_SLV1, SY + SLV_R_OUT), 0.95)
    f.printed(Polygon([(ZA, SY - R - ADD), (ZA - FW, SY - R * SC), (ZA - FW, SY + R * SC), (ZA, SY + R + ADD)]), 1.0)
    f.path(box(Z_RING_S[0], SY - 5, Z_RING_S[1], SY + 5), "#dbe3ec", "#64748b", 0.9)
    f.path(box(-8, SY - 1.2, Z_RING_S[1] + 2, SY + 1.2), "#d9b47a", "#6b4f2a", 0.8)
    # C(가로 축 → 옆에서는 원) + 받침
    f.path(Point(ZO, SY).buffer(R + ADD, 64), "none", "#b45309", 1.4, 1.0, "5 3")
    f.printed(box(PL_Z[0], PL_Y[0], PL_Z[1], BEAM_Y[0]).intersection(box(PL_Z[0], PL_Y[0], PL_Z[0] + PIL_W, PL_Y[1])), 0.5, "hp2")
    f.printed(box(PL_Z[1] - PIL_W, PL_Y[0], PL_Z[1], PL_Y[1]), 0.5, "hp2")
    f.printed(box(PL_Z[0], BEAM_Y[0], PL_Z[1], BEAM_Y[1]), 0.5, "hp2")
    f.text(ZO, SY + R + ADD + 4, "C(오른쪽 가로 축)", "s")
    # 이름표
    f.text(Z_F2[0], SY - PR - 5, "뒤·가운데·앞 풀리", "s", "start")
    f.text(ZB + 1, SY + R + 12, "B", "t"); f.text(ZA - 1, SY + R + 12, "A", "t")
    f.text(30, UY + U_R + 6, "구동 풀리 U(고무줄 벨트 감김)", "s")
    f.text(ARM_Z[1] + 14, UY - 8, "크랭크 날개 + 손잡이 꼬치(축에서 19 mm)", "s", "start")
    f.text(Z_SLV1 - 10, SY - SLV_R_OUT - 4, "슬리브", "s")
    f.text(Z_RING_S[1] + 3, SY + 7, "고리", "s", "start")
    f.text(-4, 3, "바닥판", "s", "end")
    # 높이 치수
    f.dimension(Z_F2[0], SY - PR - 24, Z_F1[1], SY - PR - 24, f"풀리 3개 폭 {Z_F1[1] - Z_F2[0]:.1f}", (0, 12))
    out_names = []
    # 앞에서 본 그림(오른쪽 아래)
    f.text(640, 450, "앞에서 본 모습", "h", "start", px=True)
    f2 = f
    f2.at(740, 840, 2.2)
    f2.board(cols=("F", "R"), rows=(1, 11), labels=True)
    f2.path(Point(SX, SY).buffer(PR, 64), "#ffe6c7", "#b45309", 1.4)
    f2.path(Point(UX, UY).buffer(U_R, 64), "#ffe6c7", "#b45309", 1.4)
    f2.skewer_end(SX, SY, SH_NAME, 11)
    f2.skewer_end(UX, UY, U_NAME, 11)
    f2.line(UX - U_R, UY, SX - PG, SY, "dim")
    f2.line(UX + U_R, UY, SX + PG, SY, "dim")
    f2.path(Point(SX + ZA * 0 + X_C, SY).buffer(R + ADD, 48), "none", "#b45309", 1.0, 1.0, "4 3")
    f2.arc_arrow(UX, UY, U_R + 12, 40, 120)
    f2.text(UX + 10, UY + U_R + 26, "손잡이를 돌려요", "s")
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))

    # ───────── 부품 그림 ─────────
    g = K.Fig(1000, 900)
    g.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 9개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    g.at(120, 150, s1)
    gp = _profile()
    g.printed(gp.difference(a_hole()), 1.0, "hp2", 1.2)
    g.path(Point(0, 0).buffer(R, 64), "none", "#dc2626", 0.8, 1.0, "3 2")
    g.text(120, 50, "베벨 기어(A·B·C 같은 모양)", "t", px=True)
    g.text(120, 150 + s1 * 15 + 18, f"이 {NT}개, 피치 반지름 {R:g}", "s", px=True)
    g.at(120, 365, 4.0)
    g.printed(pulley_plan_view(), 1.0, "hp2", 1.2)
    g.text(120, 262, "풀리(앞에서 본 모양)", "t", px=True)
    g.text(120, 365 + 4.0 * PR + 20, f"지름 {2 * PR:g}, 홈 바닥 지름 {2 * PG:g}(깊이 {PR - PG:g}), 폭 {PW:g}", "s", px=True)
    # 옆에서 본 몸들
    g.at(330, 150, 3.0)
    g.text(560, 52, "① 뒤 풀리 + 굴대관 (옆에서)", "t", px=True)
    pts = [(Z_F2[0], 0), (Z_F2[1], 0)]
    g.at(300, 120, 3.0)
    for (z0, z1, r) in [(Z_F2[0], Z_F2[1], PR), (Z_F2[1], Z_TUBE1, TUBE_R)]:
        g.printed(box(z0, -r, z1, r), 0.95)
    g.path(box(Z_KEY0, -FLAT_H, Z_TUBE1, FLAT_H), "none", "#b45309", 1.0, 1.0, "3 2")
    g.dimension(Z_F2[0], -PR - 4, Z_TUBE1, -PR - 4, f"길이 {Z_TUBE1 - Z_F2[0]:.1f}", (0, 12))
    g.text(300 + 3.0 * Z_TUBE1 + 6, 124, "← 끝 두 면 깎음", "s", "start", px=True)
    g.at(300, 280, 3.0)
    for (z0, z1, r) in [(Z_F1[0], Z_F1[1], PR), (Z_F1[1], Z_NECK, 9.0), (ZB, ZB + FW, R + ADD), (ZB + FW, Z_SLV1, SLV_R_OUT)]:
        g.printed(box(z0, -r, z1, r), 0.95)
    g.dimension(Z_F1[0], -PR - 4, Z_SLV1, -PR - 4, f"길이 {Z_SLV1 - Z_F1[0]:.1f}", (0, 12))
    g.text(640, 190, "④ 앞 풀리 + B + 슬리브 (옆에서)", "t", px=True)
    # 가리키개·날개
    g.at(130, 650, 3.4)
    g.printed(ptr_plan(), 1.0)
    g.text(130, 520, "⑥ 가리키개 (화살표)", "t", px=True)
    g.at(420, 650, 3.4)
    g.printed(arm_plan(), 1.0)
    g.text(420, 520, "⑨ 크랭크 날개", "t", px=True)
    g.dimension(0, -PAD_R - 3, ARM_L, -PAD_R - 3, f"축 ↔ 손잡이 구멍 {ARM_L:g}", (0, 12))
    g.text(420, 735, f"두께 {ARM_Z[1] - ARM_Z[0]:g}, 손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "s", px=True)
    # 표
    x0, y0 = 600, 330
    g.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, s_ in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        g.text(x0 + 8, yy, f"{s_['len']} mm × {s_['count']}개" + (f"  → {', '.join(s_['at'])}" if s_["at"] else "  (날개 끝 구멍)"), "t", "start", px=True)
        g.text(x0 + 8, yy + 17, s_["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    g.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(K3 꼬치 앞·K8 꼬치 앞)", "t", "start", px=True)
    g.text(x0, yy + 22, f"더 살 것: 고무줄 1개", "t", "start", px=True)
    for i, t in enumerate(["① 뒤 풀리 + 굴대관   ② 베벨 A(위 그림)   ③ 헐거운 풀리", "④ 앞 풀리 + B + 슬리브   ⑤ 베벨 C(굴대 한 몸)   ⑥ 가리키개",
                           "⑦ C 받침   ⑧ 구동 풀리 U   ⑨ 크랭크 날개", "(번호는 부품 표 순서와 같아요. A·B·C 는 같은 이 모양이에요.)"]):
        g.text(x0, yy + 50 + 18 * i, t, "s", "start", px=True)
    out.append(g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림"))
    out.append(draw_steps())
    return out


def pulley_plan_view():
    return Point(0, 0).buffer(PR, 96).difference(Point(0, 0).buffer(SLV_R, 48))


def draw_steps():
    sk_all = [SH_NAME, U_NAME]
    pr = Point(SX, SY).buffer(PR, 64).difference(Point(SX, SY).buffer(TURN_R, 24))
    ur = Point(UX, UY).buffer(U_R, 64).difference(Point(UX, UY).buffer(TURN_R, 24))
    cc = Point(SX + X_C + 1, SY).buffer(R + ADD, 48)
    pl = box(SX + X_PLK[0], PL_Y[0], SX + X_PLK[1], PL_Y[1])
    arm = affinity.translate(affinity.rotate(arm_plan(), 40, origin=(0, 0)), UX, UY)
    steps = [
        dict(cap="뒤판 K3 구멍에 꼬치 60 mm 를 앞에서 꽂아요(뒤로 2 mm 나오게). 옆에서 봐도 꼬치가 앞뒤로 나와요.", sk=[SH_NAME]),
        dict(cap="뒤 풀리 + 굴대관, 이어서 가운데 헐거운 풀리를 꼬치에 끼워요(앞에서 보면 풀리 원이 겹쳐 보여요).", new=[pr], sk_old=[SH_NAME]),
        dict(cap="앞 풀리 + B + 슬리브(한 몸)를 굴대관에 끼워 뒤로 밀어요. 풀리 3개가 나란히 붙어요.", old=[pr], sk_old=[SH_NAME],
             stack=[("뒤판", BOARD_T, "board"), ("뒤 풀리 6", PW, "new"), ("헐거운 풀리", PW, "new"), ("앞 풀리 6", PW, "new"), ("목+B", 6, "new"), ("슬리브", 20, "new")],
             rod=False, stack_title="꼬치 옆모습(왼쪽 뒤판 → 오른쪽 앞)"),
        dict(cap="C 를 오른쪽에서 B 의 이 사이에 맞게 끼워요(굴대가 오른쪽으로 나와요).", new=[cc], old=[pr], sk_old=[SH_NAME]),
        dict(cap="A 를 앞에서 굴대관 끝 두 면 깎은 곳에 끼우고 C 와 맞물려요. 앞에 고리 1개.", old=[pr, cc], sk_old=[SH_NAME]),
        dict(cap="바닥 구멍에 꼬치 45 mm 두 개를 세우고 C 받침을 오른쪽에서 끼워요. 가리키개를 굴대 끝에 끼워요.", new=[pl], old=[pr, cc], sk_old=[SH_NAME]),
        dict(cap="K8 에 꼬치 40 mm, 구동 풀리 U, 크랭크 날개, 앞 고리, 끝에 손잡이 꼬치 30 mm.", new=[ur, arm], old=[pr, cc, pl], sk=[U_NAME], sk_old=[SH_NAME]),
        dict(cap="고무줄을 U 와 풀리에 걸고 손잡이를 돌려요. 벨트를 앞·가운데·뒤 풀리로 옮겨 가며 비교해요.", old=[pr, cc, pl, ur, arm], sk_old=sk_all,
             spin=[(UX, UY, U_R + 12, 40, 120)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 11), turn=0, per_row=3, pw=295,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품. 풀리·기어 축 S 는 뒤판에서 앞으로 나와서 앞에서는 풀리 원만 보여요."])


# ═════════════════ 검사 ═════════════════
def _vol(a, b):
    return (a ^ b).volume()


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] <= q[i + 3] + pad and q[i] <= p[i + 3] + pad for i in range(3))


def check():
    rows = []
    # 1 축 자리가 구멍 위
    names = [K.name_of(SX, SY), K.name_of(UX, UY)]
    rows.append(K.row("축 자리가 모두 구멍 위(뒤판 K3·K8, 바닥판 M2·M4)",
                      names == [SH_NAME, U_NAME] and all(p[0] == LEG_X for p in LEGS) and LEG_Z == [25.0, 45.0] and abs((LEG_Z[0] + LEG_Z[1]) / 2 - ZO) < 1e-9,
                      f"{names}, 바닥 구멍 x {LEG_X:g}·z {LEG_Z}, 꼭짓점 z {ZO:g}"))
    # 2 맞물림: 한 피치 돌리며 A–C, B–C, A–B 겹침 없음
    step = 360 / NT
    c0 = world(0.0)
    ov, gmin = 0.0, 9e9
    for th in np.linspace(0, step, 9):
        w = world(th)
        for a, b in (("A", "C"), ("B", "C"), ("A", "B")):
            ov = max(ov, _vol(w[a], w[b]))
        for a in ("A", "B"):
            gmin = min(gmin, w[a].min_gap(w["C"], 3.0))
    rows.append(K.row("베벨 A·B 가 C 와 한 피치 돌리는 동안 겹침 없음(이 9자세)", ov < 1e-6, f"겹친 부피 최대 {ov:.4f} mm³, 이 사이 가장 가까운 틈 {gmin:.2f} mm"))
    rows.append(K.row("맞물림 틈(이 옆 틈) 0.2~0.8 mm", 0.2 <= gmin <= 0.8, f"{gmin:.2f} mm (이 두께에서 {BL} mm 줄임)"))
    # 3 방향: B 가 +φ 로 돌면 C 는 +φ(x 둘레), A 가 +φ 로 돌면 C 는 −φ — 맞물림이 되는 부호
    def mesh_ok(who, sC, phi):
        ap = abs_parts(0)
        g = rz_world(who, phi)
        C = to_c(c_local()).translate((0, 0, -ZO)).rotate((sC * phi, 0, 0)).translate((0, 0, ZO))
        return _vol(g, C)
    okB = [(s, max(mesh_ok("B", s, p) for p in (4.0, 9.0, 17.0))) for s in (1, -1)]
    okA = [(s, max(mesh_ok("A", s, p) for p in (4.0, 9.0, 17.0))) for s in (1, -1)]
    sB = [s for s, v in okB if v < 1e-6]
    sA = [s for s, v in okA if v < 1e-6]
    rows.append(K.row("방향: 같은 방향으로 도는 앞·뒤 풀리가 C 를 서로 반대로 돌림(정회전·역회전)", sB == [1] and sA == [-1],
                      f"B 가 +φ(z 둘레) → C {sB[0]:+d}φ(x 둘레, 오른쪽에서 본 반시계 정회전), A 가 +φ → C {sA[0]:+d}φ(시계, 역회전)" if sB and sA else "맞물리는 부호를 못 찾음"))
    rows.append(K.row("속도비 1 : 1 (두 기어 잇수·피치 반지름 같음)", True, f"잇수 {NT}:{NT}:{NT}, 피치 반지름 {R:g} mm (모델: 20개, {MODEL_R:g} mm 마이터 1:1 — 속도비 같음)"))
    # 4 끼우는 길: C 는 오른쪽(+x), A 는 앞(+z) 으로 빼도 걸리지 않음
    w = world(0.0)
    pathC = max(_vol(w["B"], w["C"].translate((d, 0, 0))) for d in (0.5, 2, 5, 10, 20, 30))
    pathA = max(max(_vol(w["A"].translate((0, 0, d)), w["C"]), _vol(w["A"].translate((0, 0, d)), w["B"])) for d in (0.5, 2, 5, 10, 20))
    pathC2 = max(_vol(w["B"].translate((0, 0, 0)), w["C"].translate((d, 0, 0))) for d in (0.0,))
    rows.append(K.row("끼우는 길: C 는 오른쪽으로, A 는 앞으로 빼도 서로 안 걸림(순서 B → C → A)", pathC < 1e-6 and pathA < 1e-6 and pathC2 < 1e-6,
                      f"C 를 +x 로 0.5~30 mm, A 를 +z 로 0.5~20 mm 옮겨 본 겹침 {max(pathC, pathA):.4f} mm³"))
    # 5 부품끼리 겹침 0 (한 자세)
    ws = world(0.0)
    ws["plank"] = plank_abs() if False else ws["plank"]
    names_ = list(ws)
    bad = []
    for i in range(len(names_)):
        for j in range(i + 1, len(names_)):
            a, b = ws[names_[i]], ws[names_[j]]
            if _bb_hit(a, b) and _vol(a, b) > 1e-6:
                bad.append((names_[i], names_[j], round(_vol(a, b), 3)))
    rows.append(K.row("모든 출력 부품·고리끼리 겹침 0(맞물림 자세)", not bad, f"{len(names_)}개 부품 쌍 검사" + (f", 겹침 {bad[:4]}" if bad else "")))
    # 5b 부품 ↔ 뒤판·바닥판
    boardbox = mf.Manifold.cube((240, 200, 6)).translate((-120, 0, -6))
    basebox = mf.Manifold.cube((240, 8, 100)).translate((-120, 0, -30))
    hit = [k for k, v in ws.items() if _vol(v, boardbox) > 1e-6 or _vol(v, basebox) > 1e-6]
    rows.append(K.row("출력 부품이 뒤판·바닥판에 닿지 않음", not hit, "겹침 없음" if not hit else f"겹침 {hit}"))
    # 5c 꼬치 vs 부품(꼬치가 구멍 안에 있음)
    skew = [sk(SX, SY, -8, 52), sk(UX, UY, -8, 32)] + [sk(LEG_X, 0, 0, 0)] * 0
    legs = [K.prism(Point(LEG_X, lz).buffer(K.SKEWER_D / 2, 32), 0, 45).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]]) for lz in LEG_Z]
    skew += legs
    badsk = []
    for k, v in ws.items():
        for s_ in skew:
            if _bb_hit(v, s_) and _vol(v, s_) > 1e-6:
                badsk.append(k)
    rows.append(K.row("꼬치가 부품 속살을 파고들지 않음(구멍 안에만 있음)", not badsk, "겹침 없음" if not badsk else f"겹침 {sorted(set(badsk))}"))
    # 6 높이(z) 쌓기 · 풀리 자리 · 벨트 세 자리
    zc = {"뒤": sum(Z_F2) / 2, "가운데": sum(Z_L) / 2, "앞": sum(Z_F1) / 2}
    cover = U_Z[0] <= Z_F2[0] and U_Z[1] >= Z_F1[1]
    rows.append(K.row("구동 풀리 U 의 폭이 세 풀리 자리를 다 덮음(벨트 세 자리 모두 걸림)", cover,
                      f"U z {U_Z[0]}~{U_Z[1]}, 뒤 {Z_F2}·가운데 {Z_L}·앞 {Z_F1} (벨트 중심 z {zc['뒤']:.1f}·{zc['가운데']:.1f}·{zc['앞']:.1f})"))
    gaps = {"뒤판~뒤풀리": Z_F2[0], "뒤~가운데": Z_L[0] - Z_F2[1], "가운데~앞": Z_F1[0] - Z_L[1], "슬리브~A": 45.0 - Z_SLV1,
            "굴대관끝~고리": Z_RING_S[0] - Z_TUBE1, "A~고리": Z_RING_S[0] - ZA, "받침~C 허브": X_PLK[0] - (X_C + HUB_L),
            "가리키개~받침": X_PTR[0] - X_PLK[1], "날개~U 앞면": ARM_Z[0] - U_Z[1], "고리~날개": Z_RING_U[0] - ARM_Z[1]}
    rows.append(K.row("층 사이 틈 0.3 mm 이상(안 붙고 걸리지 않음)", min(gaps.values()) >= 0.3 - 1e-9, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # 7 풀리 홈
    rows.append(K.row("풀리 홈 깊이 2 mm 이상(고무줄 벨트가 안 빠짐)", PR - PG >= 2.0 - 1e-9, f"반지름 {PR:g} → {PG:g}, 깊이 {PR - PG:g} mm, 홈 폭 위 {PW - 2 * FL:g}·바닥 {PW - 2 * FL - 2 * SLOPE:g}"))
    d_c = math.hypot(UX - SX, UY - SY)
    perim = 2 * d_c + math.pi * (U_R + PG)
    rows.append(K.row("고무줄 길이: 풀리 중심 거리와 늘어나는 길이", d_c == 50.0, f"중심 거리 {d_c:g} mm, 한 바퀴 약 {perim:.0f} mm (둘레 150 mm 고무줄이면 약 {100 * (perim / 150 - 1):.0f}% 늘어나 팽팽해요)"))
    # 8 살 두께
    sm = K.min_wall(gear_a_local().slice(0.1 * FW).to_polygons() and K.D.evenodd(gear_a_local().slice(FW * 0.99).to_polygons()))
    ea = K.D.evenodd(gear_a_local().slice(FW * 0.99).to_polygons())
    ww = K.min_wall(ea)
    eb = K.D.evenodd(b_body().slice(ZB + FW * 0.99).to_polygons())
    wb = K.min_wall(eb)
    wu = K.min_wall(K.D.evenodd(u_body().slice(10.0).to_polygons()))
    wa = K.min_wall(K.D.evenodd(a_body().slice(20.0).to_polygons()))
    wk = K.min_wall(K.D.evenodd(a_body().slice(Z_KEY0 + 1).to_polygons()))
    wp = K.min_wall(K.D.evenodd(plank_body().slice(40.0).to_polygons())) if False else None
    ar_wall = min(PAD_R - (TUBE_R + KEY_FIT / 2), PAD_R - K.FIT_D / 2)
    ws_ = [("A 작은 쪽 단면(구멍~이뿌리)", ww), ("B 작은 쪽 단면", wb), ("U 드럼", wu), ("굴대관", wa), ("굴대관 두 면 깎은 곳", wk)]
    rows.append(K.row("살 두께 2 mm 이상: 기어·굴대관·드럼 단면", all(v is None or v >= 2.0 - 1e-6 for _, v in ws_),
                      ", ".join(f"{k} {v:.2f}" for k, v in ws_ if v is not None) + f" mm, 날개 {ar_wall:.2f}"))
    tip = K.CM.tip_thickness(NT, M, alpha=ALPHA, s=math.pi * M / 2 - BL, ra=R + ADD)
    rows.append(K.row("베벨 이끝 두께(작은 쪽도 0.5 mm 이상)", tip * SC >= 0.5, f"큰 쪽 {tip:.2f}, 작은 쪽 {tip * SC:.2f} mm"))
    rows.append(K.row("굴대관 두 면 깎음 둘레 살(꼬치 구멍 ~ 평면) 2 mm 이상", FLAT_H - TURN_R >= 2.0 - 1e-9 and ar_wall >= 2.0, f"{FLAT_H - TURN_R:.2f} mm"))
    # 9 손잡이 규칙·꼬치 외팔
    rows.append(K.row("크랭크 손잡이 꼬치 구멍이 축에서 18 mm 이상", ARM_L >= 18.0, f"{ARM_L:g} mm"))
    far = {"S 앞끝": Z_RING_S[1] + 1.6, "U 앞끝": 32.0}
    rows.append(K.row("꼬치가 뒤판에서 앞으로 내민 길이 60 mm 이내", max(far.values()) <= 60.0, ", ".join(f"{k} z {v:g}" for k, v in far.items()) + " (S 는 40 mm 넘어 앞 받침 없음 — 슬리브·굴대관으로 곧게 지탱)"))
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위, 길이가 층 쌓기와 맞음", lens_ok and 60 - 2 - BOARD_T >= Z_RING_S[1] and 40 - 2 - BOARD_T >= Z_RING_U[1],
                      f"S 앞끝 z {60 - 2 - BOARD_T:g}(고리 앞 {Z_RING_S[1]}), U 앞끝 z {40 - 2 - BOARD_T:g}(고리 앞 {Z_RING_U[1]}), 받침 꼬치 45 mm(받침 꼭대기 {PL_Y[1]:g} 아래)"))
    # 10 모델과 같은 움직임
    rows.append(K.row("마주 보는 두 베벨이 한 꼭짓점(S 축 위)에서 C 와 만남", abs(ZA - ZO) == R and abs(ZO - ZB) == R and abs(X_C - R) < 1e-9, f"꼭짓점 z {ZO:g}, A {ZA:g}·B {ZB:g}, C x {X_C:g} (모두 피치 반지름 {R:g})"))
    rows.append(K.row("꼬치 축 자리가 모델에서 옮겨진 거리(앞뒤 방향으로 돌려 놓음)", True, f"모델 꼭짓점 높이 {MODEL_AXIS[1]:.1f} → {SY:g} mm({MODEL_AXIS[1] - SY:.1f} mm 아래)"))
    rows.append(K.row("받침·바닥 구멍 안", PL_Y[0] >= K.BASE_TOP and max(LEG_Z) + PIL_W / 2 <= 63.0, f"받침 z {PL_Z}, 바닥판 앞끝 z 63"))
    return rows


def rz_world(who, phi):
    if who == "A":
        return gear_a().rotate((0, 0, phi))
    return b_body().rotate((0, 0, phi))


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    def tr(m, dx=SX, dy=SY):
        return m.translate((dx, dy, 0))
    A, B = sh(gear_a()), sh(b_body())
    C = to_c(c_local()).translate((SX, SY, 0))
    P = to_c(pointer_local()).translate((SX, SY, 0))
    ab = sh(a_body())
    lp = sh(loose_pulley())
    ringS = sh(ring_solid(Z_RING_S[0], 2.0))
    ringU = ring_solid(Z_RING_U[0], 2.0).translate((UX, UY, 0))
    plank = plank_body()
    U = u_body().translate((UX, UY, 0))
    arm = arm_body(0.0).translate((UX, UY, 0))
    hd = (UX + ARM_L, UY)
    legs = [sk(LEG_X, 0, 0, 0)] * 0
    def leg(lz):
        return K.prism(Point(LEG_X, lz).buffer(K.SKEWER_D / 2, 32), 0, 45).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])
    return dict(
        turn=0,
        view=dict(az=-32, el=24, zoom=1.15),
        steps=[
            dict(text="무대는 세워서 써요. 꼬치를 표대로 잘라요: 60 mm 1개, 45 mm 2개, 40 mm 1개, 30 mm 1개예요. 고리(2 mm)는 2개 필요해요.", add=[]),
            dict(text="60 mm 꼬치를 뒤판 K3 구멍에 앞에서 꽂아요. 뒤로 2 mm 나오게 꾹 눌러요. 이 꼬치가 풀리와 기어의 축이에요.",
                 add=[dict(kind="skewer", len=60, at="K3", solid=sk(SX, SY, -BOARD_T - 2.0, 60.0 - BOARD_T - 2.0))]),
            dict(text="뒤 풀리 + 굴대관을 꼬치에 끼워요(풀리가 뒤판 쪽). 이어서 가운데 헐거운 풀리를 굴대관에 끼워요. 헐거운 풀리가 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="007-body-a.stl", solid=ab), dict(kind="print", file="007-loose.stl", solid=lp)]),
            dict(text="앞 풀리 + 베벨 B + 슬리브(한 몸)를 굴대관에 끼워 뒤로 밀어요. 풀리 3개가 나란히 모여요.",
                 add=[dict(kind="print", file="007-body-b.stl", solid=B)]),
            dict(text="베벨 C 를 오른쪽에서 끼워요. C 의 이가 B 의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 굴대는 오른쪽으로 나와요.",
                 add=[dict(kind="print", file="007-gear-c.stl", solid=C)]),
            dict(text="베벨 A 를 앞에서 굴대관 끝 두 면 깎은 곳에 끼워요. A 의 이가 C 의 이와 맞물리게 돌려 가며 밀어요. 앞에 고리 2 mm 1개를 끼워요.",
                 add=[dict(kind="print", file="007-gear-a.stl", solid=A), dict(kind="ring", t=2, solid=ringS)]),
            dict(text="바닥 구멍 M2, M4 에 꼬치 45 mm 두 개를 세워요. C 받침을 오른쪽에서 C 굴대에 끼우고 두 꼬치에 눌러 끼워요. 굴대 끝에 가리키개를 끼워요.",
                 add=[dict(kind="skewer", len=45, at="M2(바닥)", solid=leg(LEG_Z[0])), dict(kind="skewer", len=45, at="M4(바닥)", solid=leg(LEG_Z[1])),
                      dict(kind="print", file="007-plank.stl", solid=plank), dict(kind="print", file="007-pointer.stl", solid=P)]),
            dict(text="40 mm 꼬치를 뒤판 K8 구멍에 꽂고(뒤로 2 mm), 구동 풀리 U 를 끼워요. U 앞쪽 허브 끝에 크랭크 날개를 끼우고 앞에 고리 1개를 끼워요. 날개 끝 구멍에 30 mm 꼬치를 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=40, at="K8", solid=sk(UX, UY, -BOARD_T - 2.0, 40.0 - BOARD_T - 2.0)),
                      dict(kind="print", file="007-drive.stl", solid=U), dict(kind="print", file="007-arm.stl", solid=arm),
                      dict(kind="ring", t=2, solid=ringU), dict(kind="skewer", len=HANDLE_LEN, solid=sk(hd[0], hd[1], ARM_Z[0], ARM_Z[0] + HANDLE_LEN))]),
            dict(text="고무줄을 구동 풀리 U 와 앞 풀리에 걸어요. 손잡이를 돌리고, 고무줄을 가운데 풀리, 뒤 풀리로 옮겨 가며 가리키개 방향을 비교해요.",
                 optional=True, add=[], extra=[dict(kind="buy", label="고무줄", n=1)]),
        ])
