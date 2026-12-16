# 022 도르래 배열(2×2×2 = 8배) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m022.ts, 설계표 docs/mm507-sheets/022.md 를 참고.
# 줄 3개: 줄마다 왼쪽 끝은 줄 걸이(뒤판에 꼬치로 건 출력 부품)에 매고, 움직도르래 밑을 돌려 올라가
# 줄 3·2 의 오른쪽 끝은 바로 위 움직도르래의 아랫 구멍에, 줄 1 의 오른쪽 끝은 고정 도르래 위를 넘어 손잡이 구슬에 맨다.
# 움직도르래마다 줄 두 가닥이 받치므로 힘이 반씩(2 × 2 × 2 = 8배 이득), 손이 8 당기면 짐이 1 올라온다.
# 모델처럼 도르래를 반지름(줄 가운데) 만큼씩 왼쪽으로 밀어 계단으로 걸어서 줄 가닥이 모두 수직이다.
# 짐 = 100원 동전 8개를 담은 받침. 받침은 끈 두 가닥(「짐 끈」)으로 맨 아래 움직도르래의 아랫 구멍에 매단다.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일은 조립 좌표(뒤판 앞면 z = 0, 뒤판은 z −6~0)를 쓴다.
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 22
NAME = "도르래 배열"
MODEL = "m022"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
RC = 8.0                         # 줄 가운데 반지름(모델의 도르래 반지름 0.16 × 50 = 8). 도르래 4개가 모두 같은 크기
ROPE_D = 1.5                     # 끈 지름(면실 1.5 mm 안팎)
GW = 0.4                         # 홈 바닥 폭(좁게 해서 줄이 45° 벽 두 곳에 걸려 쐐기처럼 끼어요)
W_P = 10.0                       # 도르래 두께
GROOVE = 2.4                     # 홈 깊이(바닥 → 바깥)


def r_floor(rc=RC):              # 홈 바닥 반지름. 줄이 45° 벽 두 곳에 닿아 앉으면 줄 가운데는 바닥보다 r·√2 − 바닥 반폭 만큼 위(0.86)
    return rc - (ROPE_D / 2 * math.sqrt(2) - GW / 2)


def r_out(rc=RC):                # 바깥 반지름
    return r_floor(rc) + GROOVE


RO = r_out()                     # 9.94

# 고정 도르래·줄 걸이(뒤판 구멍 위). 움직도르래는 뒤판에 꽂지 않고 줄에 매달린다.
XF, YF = 20.0, 160.0             # 고정 도르래 축 = 구멍 M15
HOLE_F = "M15"
XM = {1: XF - 2 * RC, 2: XF - 3 * RC, 3: XF - 4 * RC}      # 움직도르래 가운데 x(위 1 → 아래 3), 한 단계마다 RC 씩 왼쪽
XA = {1: XF - 3 * RC, 2: XF - 4 * RC, 3: XF - 5 * RC}      # 줄이 걸이에서 내려오는 x(= 도르래 가운데 − RC)
YM0 = {1: 120.0, 2: 90.0, 3: 60.0}                         # 움직도르래 가운데 높이(짐이 바닥판에 앉은 쉬는 자세)
YE = YF                          # 줄 걸이 구멍 줄 높이
BH = 10.0                        # 줄 걸이 막대 높이
A_Y = YE - BH / 2                # 줄이 걸이 아래로 나오는 높이 155
BX = XF - 50.0                   # 줄 걸이 다리 꼬치 x = −30
HOLES_B = (K.name_of(BX, YE), K.name_of(BX, YE - 20.0))      # H15, H13
HAND_X = XF + RC                 # 손으로 당기는 줄의 x = 28
HAND0 = 100.0                    # 구슬 위 끝 높이(쉬는 자세)
U_MAX = 5.0                      # 짐이 올라가는 높이

# 앞뒤(z) 쌓기. 줄 면 ZR = 모든 도르래 홈 가운데
ZR = 17.5
PULLEY_BACK, PULLEY_FRONT = ZR - W_P / 2, ZR + W_P / 2       # 12.5 ~ 22.5
GAP_Z = 0.5
T_BAR_M = 6.0                    # 움직도르래 틀 두께
Z0_M = PULLEY_BACK - GAP_Z - T_BAR_M                          # 틀 뒷면 z = 6
TAB_FACE = ZR - ROPE_D / 2       # 눈 둘레 앞면 16.75: 줄이 그 면에 누워 줄 가운데가 ZR
RING2_Z = (PULLEY_FRONT + GAP_Z, PULLEY_FRONT + GAP_Z + 2.0)  # 앞 고리 23 ~ 25
Z_F_BACK = PULLEY_BACK - GAP_Z   # 고정 도르래 뒤 4 mm 고리 셋(12 mm)

# 틀: 가운데 꼬치 구멍, 아래쪽에 줄을 매는 눈(두꺼운 돌기) 하나
GAP_T = 1.0                      # 도르래 바깥과 눈 돌기 사이
TAB_R = 4.2                      # 눈 돌기 반지름
EYE_R = 2.0                      # 줄 구멍 Ø4 (앞에서 들어가 뒤에서 매듭)
BAR_HALF = 6.0                   # 막대 반폭(폭 12)
BAR_TOP = 7.0                    # 축에서 위쪽 끝까지
D_EYE = RO + GAP_T + TAB_R       # 도르래 가운데 → 눈 구멍 가운데 = 15.14

# 줄 걸이: 다리(뒤판에 꼬치 둘) + 구멍 셋을 위아래로 뚫은 막대
PLATE_T = 6.0                    # 다리 판 두께
Z_BLK = 22.0                     # 막대 앞면 z
BLK_X = (XA[3] - 4.0, XA[1] + 4.0)

# 짐 받침(컵 + 양옆 귀)
CUP_IN = 25.6
WALL = 2.0
FLOOR_T = 2.0
N_COIN = 8
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
IN_H = 16.0                      # 컵 속 깊이(동전 8개 14.0 mm + 여유 2)
CUP_H = FLOOR_T + IN_H           # 18
CUP_HW = CUP_IN / 2 + WALL       # 14.8
CUP_Z = (ZR - CUP_HW, ZR + CUP_HW)
EAR_X = (CUP_IN / 2, CUP_IN / 2 + 8.0)     # 12.8 ~ 20.8
EAR_HX = (EAR_X[0] + EAR_X[1]) / 2         # 귀 구멍 가운데 x = 16.8
EAR_HY = CUP_H + 5.0             # 귀 구멍 높이(컵 바닥에서)
EAR_Z = (TAB_FACE - 6.0, TAB_FACE)
X_C = XM[3]                      # 짐 받침 가운데 x
Y_C0 = K.BASE_TOP                # 쉬는 자세에서 받침 바닥 높이

# 손잡이(구슬)
GR_R, GR_H, GR_HOLE = 4.0, 10.0, 1.6

# 소품 두께
BASE_TOP = K.BASE_TOP


# ═════════════════ 줄 길이·움직임(줄 길이가 일정하다는 식으로 푼다) ═════════════════
def _strand_len(a, b):
    return abs(b - a)


# 쉬는 자세의 줄 길이(걸이 아래 A_Y 에서 시작)
def _lens_rest():
    y1, y2, y3 = YM0[1], YM0[2], YM0[3]
    L3 = (A_Y - y3) + math.pi * RC + (y2 - D_EYE - y3)
    L2 = (A_Y - y2) + math.pi * RC + (y1 - D_EYE - y2)
    L1 = (A_Y - y1) + math.pi * RC + (YF - y1) + math.pi * RC + (YF - HAND0)
    return L1, L2, L3


L1_0, L2_0, L3_0 = _lens_rest()


@lru_cache(maxsize=None)
def kin(u):
    """짐(움직도르래 3 과 받침)이 u 올랐을 때 (y1, y2, y3, 구슬 위 끝). 줄 길이가 변하지 않는다는 식에서 푼다."""
    y3 = YM0[3] + u
    y2 = L3_0 - (A_Y - y3) - math.pi * RC + D_EYE + y3          # 줄 3: 아래 가닥 + 반 바퀴 + 오른쪽 가닥 = 일정
    y1 = L2_0 - (A_Y - y2) - math.pi * RC + D_EYE + y2          # 줄 2
    ht = YF - (L1_0 - (A_Y - y1) - 2 * math.pi * RC - (YF - y1))  # 줄 1: 구슬 위 끝
    return y1, y2, y3, ht


def hand_drop(u):
    return kin(0.0)[3] - kin(u)[3]


def arc(cx, cy, r, a0, a1, n=14):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rope_pts(u):
    """줄 3개의 꺾은선(앞에서 본 x, y). 줄 1 은 구슬 위 끝까지."""
    y1, y2, y3, ht = kin(u)
    ys = {1: y1, 2: y2, 3: y3}
    out = {}
    out[3] = [(XA[3], A_Y), (XA[3], y3)] + arc(XM[3], y3, RC, math.pi, 2 * math.pi)[1:] + [(XM[2], y2 - D_EYE)]
    out[2] = [(XA[2], A_Y), (XA[2], y2)] + arc(XM[2], y2, RC, math.pi, 2 * math.pi)[1:] + [(XM[1], y1 - D_EYE)]
    out[1] = ([(XA[1], A_Y), (XA[1], y1)] + arc(XM[1], y1, RC, math.pi, 2 * math.pi)[1:] + [(XF - RC, YF)]
              + arc(XF, YF, RC, math.pi, 0.0)[1:] + [(HAND_X, ht)])
    return out


def cord_pts(u):
    """짐 끈 두 가닥: 맨 아래 움직도르래 아랫 구멍 → 받침 귀 구멍(왼쪽·오른쪽)"""
    y1, y2, y3, ht = kin(u)
    eye = (XM[3], y3 - D_EYE)
    return [[eye, (X_C - EAR_HX, Y_C0 + u + EAR_HY)], [eye, (X_C + EAR_HX, Y_C0 + u + EAR_HY)]]


def rope_len_of(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(r, z0, z1, x=0.0, y=0.0, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def _round(g, r=1.5):
    return g.buffer(-r, 16).buffer(r, 16)


# ═════════════════ 도르래 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0). 축은 z. V 홈. 4개가 모두 같다."""
    R_B, R_O = r_floor(), r_out()
    zm = W_P / 2
    run = R_O - R_B
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2),
             (R_O, zm + GW / 2 + run), (R_O, W_P), (0, W_P)], 160)
    return m - K.prism(K.turn_hole(), -1, W_P + 1)


def pulley_front():
    return Point(0, 0).buffer(r_out(), 96).difference(K.turn_hole())


# ═════════════════ 움직도르래 틀(막대 + 아랫 눈) ═════════════════
def frame_shape():
    return _round(unary_union([box(-BAR_HALF, -D_EYE, BAR_HALF, BAR_TOP), Point(0, -D_EYE).buffer(TAB_R, 48)]))


def eye_hole():
    return Point(0, -D_EYE).buffer(EYE_R, 32)


def frame_plan():
    return frame_shape().difference(unary_union([K.fit_hole(), eye_hole()]))


def mover_frame_print():
    """움직도르래 틀. 뒷면이 바닥(z=0). 가운데 꼬치 구멍(꼭 끼는), 아래 눈 돌기(앞면 z = TAB_FACE − Z0_M)."""
    # 눈 돌기는 틀 바깥 둘레보다 0.1 mm 안쪽으로 겹쳐 들어가게 세우고(면이 정확히 겹치면 구멍이 생겨요), 줄 구멍은 마지막에 한 번에 뚫는다
    tab = Point(0, -D_EYE).buffer(TAB_R - 0.1, 48)
    m = K.prism(frame_shape().difference(K.fit_hole()), 0, T_BAR_M) + K.prism(tab, 0, TAB_FACE - Z0_M)
    return m - K.prism(eye_hole(), -1, TAB_FACE - Z0_M + 1)


# ═════════════════ 줄 걸이(다리 + 구멍 셋 막대) ═════════════════
def beam_leg_plan():
    leg = unary_union([K.stadium((BX, YE - 20.0), (BX, YE), 12.0), box(BX, YE - BH / 2, BLK_X[1], YE + BH / 2)])
    return leg.difference(unary_union([K.fit_hole(BX, YE), K.fit_hole(BX, YE - 20.0)]))


def beam_blk_plan():
    return box(BLK_X[0], YE - BH / 2, BLK_X[1], YE + BH / 2)


def beam_print():
    """줄 걸이. 뒷면(뒤판 쪽)이 바닥 z=0. 다리 판 z 0~6(꼬치 구멍 둘), 막대 z 0~22 에 줄 구멍(위아래로 뚫린 Ø4) 셋."""
    m = K.prism(beam_leg_plan(), 0, PLATE_T) + K.prism(beam_blk_plan(), PLATE_T, Z_BLK)
    for i in (1, 2, 3):
        h = mf.Manifold.cylinder(BH + 2, EYE_R, EYE_R, 32).rotate((-90, 0, 0)).translate((XA[i], YE - BH / 2 - 1, ZR))
        m = m - h
    return m


# ═════════════════ 짐 받침(컵 + 양옆 귀) ═════════════════
def ear_plan(side):
    p = Polygon([(EAR_X[0], CUP_H - 6.0), (EAR_X[1], CUP_H + 2.0), (EAR_X[1], CUP_H + 10.0), (EAR_X[0], CUP_H + 10.0)])
    p = p.difference(Point(EAR_HX, EAR_HY).buffer(EYE_R, 32))
    return affinity.scale(p, -1, 1, origin=(0, 0)) if side < 0 else p


def carrier_local():
    """조립 방향 그대로(x 가운데 0, 컵 바닥 y = 0, z 는 조립 z)"""
    z0, z1 = CUP_Z
    m = bx(-CUP_HW, CUP_HW, 0, FLOOR_T, z0, z1)
    for s in (1, -1):
        x0, x1 = (CUP_IN / 2, CUP_HW) if s > 0 else (-CUP_HW, -CUP_IN / 2)
        m = m + bx(x0, x1, 0, CUP_H, z0, z1)
    m = m + bx(-CUP_HW, CUP_HW, 0, CUP_H, z0, z0 + WALL) + bx(-CUP_HW, CUP_HW, 0, CUP_H, z1 - WALL, z1)
    for s in (1, -1):
        m = m + K.prism(ear_plan(s), EAR_Z[0], EAR_Z[1])
    return m


def carrier_print():
    """컵 바닥이 출력판. 귀는 비스듬히 받쳐 올라가서(45°) 받침 없이 뽑힌다."""
    m = carrier_local().rotate((90, 0, 0))
    b = m.bounding_box()
    return m.translate((0, -b[1], -b[2]))


def carrier_front(x0, y0):
    """앞에서 본 모양(컵 단면 + 귀)"""
    cup = box(x0 - CUP_HW, y0, x0 + CUP_HW, y0 + CUP_H).difference(box(x0 - CUP_IN / 2, y0 + FLOOR_T, x0 + CUP_IN / 2, y0 + CUP_H + 1))
    ears = unary_union([affinity.translate(ear_plan(s), x0, y0) for s in (1, -1)])
    return unary_union([cup, ears])


def grip_print():
    """손잡이 구슬. 축이 z, 바닥 z = 0. 가운데 줄 구멍 Ø3.2(줄은 위에서 꿰어 아래에서 매듭)."""
    g = Point(0, 0).buffer(GR_R, 64).difference(Point(0, 0).buffer(GR_HOLE, 32))
    return K.prism(g, 0, GR_H)


def ring_at(x, y, z0, t):
    g = Point(0, 0).buffer(K.RING_OD / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48))
    return K.prism(g, 0, t).translate((x, y, z0))


# ═════════════════ 조립 입체(조립 좌표) ═════════════════
def pulley_asm(x, y):
    return pulley_print().translate((x, y, PULLEY_BACK))


def mover_frame_asm(k, u):
    y = kin(u)[k - 1]
    return mover_frame_print().translate((XM[k], y, Z0_M))


def mover_pulley_asm(k, u):
    return pulley_asm(XM[k], kin(u)[k - 1])


def carrier_asm(u):
    return carrier_local().translate((X_C, Y_C0 + u, 0.0))


def grip_asm(u):
    ht = kin(u)[3]
    return grip_print().rotate((-90, 0, 0)).translate((HAND_X, ht - GR_H, ZR))


def rope_solid(pts, z=ZR, r=ROPE_D / 2):
    m = None
    ball = lambda q: mf.Manifold.sphere(r, 12).translate((q[0], q[1], z))
    for a, b in zip(pts, pts[1:]):
        if abs(a[0] - b[0]) < 1e-9 and abs(a[1] - b[1]) < 1e-9:
            continue
        c = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = c if m is None else m + c
    return m


def coin_stack(u):
    """컵 속 동전 8개(쌓인 모습) — 조립 좌표"""
    c = mf.Manifold.cylinder(N_COIN * COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
    c = c.translate((0, N_COIN * COIN_T - 0.05, 0))
    return c.translate((X_C, Y_C0 + u + FLOOR_T + 0.05, ZR))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="022-pulley.stl", label="도르래(4개가 모두 같아요)", count=4, make=pulley_print,
         pose="뒷면(홈이 없는 평평한 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="022-mover.stl", label="움직도르래 틀(막대 + 아랫 구멍)", count=3, make=mover_frame_print,
         pose="뒷면을 바닥에 놓고 뽑아요. 구멍 둘레 돌기는 위로 솟은 기둥이라 받침 필요 없음"),
    dict(file="022-beam.stl", label="줄 걸이(다리 + 줄 구멍 3개)", count=1, make=beam_print,
         pose="뒷면(뒤판 쪽)을 바닥에 놓고 뽑아요. 줄 구멍은 지름 4 mm 라 받침 필요 없음"),
    dict(file="022-carrier.stl", label="짐 받침(동전 컵 + 양옆 귀)", count=1, make=carrier_print,
         pose="컵 바닥을 출력판에 놓고 위로 뽑아요. 귀는 비스듬히 받쳐 올라가서 받침 필요 없음"),
    dict(file="022-grip.stl", label="손잡이 구슬", count=1, make=grip_print,
         pose="세워서(원기둥 그대로) 뽑아요. 받침 필요 없음"),
]
SK_F, SK_B, SK_M = 35, 15, 20      # 고정 도르래 축, 줄 걸이 꼬치, 움직도르래 축 꼬치 길이(mm)
SK_BACK = -K.BOARD_T               # 꼬치 뒤 끝 z = −6(뒤판 뒷면과 나란히)
SKEWERS = [
    dict(len=SK_F, count=1, use="고정 도르래 축(뒤판 뒤에서 꽂아요)", at=[HOLE_F]),
    dict(len=SK_B, count=2, use="줄 걸이를 붙잡는 꼬치(뒤판 뒤에서 꽂아요)", at=list(HOLES_B)),
    dict(len=SK_M, count=3, use="움직도르래 축(뒤판에 꽂지 않고 틀에만 끼워요)", at=[]),
]
RINGS = {2: 6, 4: 3}               # 2 mm: 고정 도르래 앞 1 + 움직도르래 앞 3 + 줄 걸이 꼬치 앞 2 / 4 mm: 고정 도르래 뒤 3


def _cut_cm(l):
    return int(math.ceil((l + 80) / 50.0) * 5)       # cm(5 cm 단위로 올림, 매듭 여유 +8 cm)


_RL = {k: rope_len_of(p) for k, p in rope_pts(0.0).items()}
CUT_ROPE = {k: _cut_cm(v + BH) for k, v in _RL.items()}
_CL = rope_len_of(cord_pts(0.0)[0])
CUT_CORD = _cut_cm(_CL)
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)",
        f"줄 1: {CUT_ROPE[1]} cm, 줄 2: {CUT_ROPE[2]} cm, 줄 3: {CUT_ROPE[3]} cm, 짐 끈: {CUT_CORD} cm 2개 (매듭 여유 포함)"),
       ("짐: 100원 동전(10원·50원 동전, 작은 너트도 돼요)", f"{N_COIN}개")]

# 학생 글에 쓰는 높이 맞춤 구멍(움직도르래 가운데 높이와 같은 높이의 뒤판 구멍 줄)
H_REF = {k: K.name_of(0.0, YM0[k]) or "?" for k in (1, 2, 3)}      # 가로 K 줄(x = 0)
H_REF3 = K.name_of(-10.0, YM0[3])                                   # 도르래 3 은 x = −12 → J
H_BEAD = K.name_of(30.0, HAND0)

GUIDE = dict(
    principle="도르래를 여러 개 이어서 힘을 줄여요. 제자리에서 돌기만 하는 도르래를 고정 도르래, 줄에 매달려 오르내리는 도르래를 움직도르래라고 해요. "
              "움직도르래는 줄 두 가닥이 짐을 나눠 들어서 줄에 걸리는 힘이 반으로 줄어요. 움직도르래 3개를 차례로 이으면 손의 힘은 2×2×2 = 8분의 1 이 돼요. "
              f"그 대신 손은 짐이 오른 높이의 8배 길이를 끌어내려야 해요. 힘을 얻으면 거리를 내놓아요.",
    steps=[
        f"꼬치를 잘라요: {SK_F} mm 1개, {SK_B} mm 2개, {SK_M} mm 3개. 뒤판 뒤에서 {HOLE_F} 구멍에 {SK_F} mm, {HOLES_B[0]}·{HOLES_B[1]} 구멍에 {SK_B} mm 꼬치를 "
        "뒤 끝이 뒤판 뒷면과 나란해지게 꽂아요.",
        f"{HOLE_F} 꼬치에 4 mm 고리 3개를 뒤판까지 밀어 넣고, 고정 도르래를 끼운 뒤 2 mm 고리를 넣어요. "
        f"줄 걸이의 다리 구멍 둘을 {HOLES_B[0]}·{HOLES_B[1]} 꼬치에 끼워 뒤판에 붙이고, 꼬치 끝에 2 mm 고리를 1개씩 넣어요.",
        f"움직도르래 틀 3개 각각 가운데 구멍에 {SK_M} mm 꼬치를 뒷면과 나란히 끼우고, 도르래를 끼운 뒤 2 mm 고리를 넣어요. 이 3개는 뒤판에 꽂지 않고 줄에 매달려요. 위에서부터 움직도르래 1, 2, 3 이라 불러요.",
        f"짐 받침을 바닥판 위, 움직도르래 3(맨 아래 도르래) 아래, 뒤판 {H_REF3} 구멍 근처에 놓고 동전 {N_COIN}개를 쌓아 넣어요. 짐 끈 2개: 한 끝은 받침 귀 구멍에 앞에서 뒤로 꿰어 매고, "
        f"다른 끝은 도르래 3 의 아랫 구멍에 같이 매요. 도르래 3 의 가운데를 {H_REF3} 구멍과 같은 높이로 들고 팽팽히 매요.",
        f"줄 3 은 한 끝을 줄 걸이 왼쪽 구멍에 아래에서 위로 꿰어 위에서 매듭지어요. 도르래 3 밑을 돌려 오른쪽으로 올린 뒤 도르래 2 의 아랫 구멍에 매요. 도르래 2 의 가운데를 {H_REF[2]} 구멍 높이로 들고 팽팽하게 맞춰요. "
        f"줄 2 는 걸이 가운데 구멍에서 시작해 도르래 2 밑을 지나, 도르래 1 의 아랫 구멍에 매요. 도르래 1 의 가운데는 {H_REF[1]} 구멍 높이로 들어 올려요.",
        f"줄 1 은 걸이 오른쪽 구멍에서 시작해 도르래 1 밑을 돌아 위로 올라가, 고정 도르래 위를 넘어 아래로 내려와요. 끝을 손잡이 구슬에 위에서 꿰어 아래에서 매듭지어요(구슬 위 끝이 {H_BEAD} 구멍 높이).",
        f"구슬을 천천히 아래로 {hand_drop(U_MAX):.0f} mm 끌어내려 봐요. 짐이 {U_MAX:g} mm 올라와요.",
    ],
    ask=[
        f"구슬을 {hand_drop(U_MAX):.0f} mm 끌어내렸더니 짐은 몇 mm 올랐어요? 움직도르래 3개를 이으면 손으로 당긴 길이는 짐이 오른 높이의 몇 배일까요?",
        "움직도르래를 하나 더 이으면(4개) 손의 힘은 얼마나 더 줄고, 손이 당길 길이는 얼마나 더 길어질까요?",
    ],
    simplify=[
        "3D 모델의 천장 들보와 고리는 없어요. 대신 뒤판에 꼬치 둘로 거는 줄 걸이(줄 구멍 3개)를 써요. 걸이·고정 도르래를 구멍 격자(10 mm)에 맞추려고 모델보다 위로 올려 앉혔어요(모델 위치에서 약 27 mm 위).",
        "모델의 고정 도르래는 움직도르래보다 조금 크지만(반지름 9 mm 와 8 mm), 같은 부품으로 4개를 뽑으려고 모두 같은 크기로 했어요. 줄이 도르래에 감기는 반지름은 모델과 같은 8 mm 예요.",
        f"모델의 넓은 추 통은 100원 동전 {N_COIN}개를 담는 컵으로 바꿨어요. 컵은 끈 두 가닥으로 도르래 3 의 아랫 구멍에 매달아요. 모델은 추를 막대로 이어 매달았어요.",
        f"짐이 올라가는 높이는 {U_MAX:g} mm 밖에 안 돼요(모델은 4 mm 쯤). 더 올리려면 도르래 사이가 더 멀어야 해서 뒤판 높이 안에 안 들어가요. 그래서 손이 당기는 길이({hand_drop(U_MAX):.0f} mm)로 8배를 보여요.",
        "도르래 블록이 무거워서(출력 부품) 짐이 가벼우면 블록이 짐을 들어 올려요. 그래서 동전을 8개 담아요. 마찰(꼬치와 구멍, 줄과 홈)도 있어서 실제로는 계산보다 조금 더 세게 당겨야 해요.",
    ],
    note="도르래·틀·줄 걸이는 뒷면을 바닥에 놓고 서서 받침 없이 뽑아요. 짐 받침은 컵 바닥을 출력판에 놓아요. 채움 20% 이상, 벽 3겹 이상. "
         "줄 구멍(Ø4)에는 면실을 꿰어 매듭을 크게 지어요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 앞모습(그림·검사) ═════════════════
def frame_front(x, y):
    return affinity.translate(frame_plan(), x, y)


def pulley_at(x, y):
    return affinity.translate(pulley_front(), x, y)


def beam_front():
    return unary_union([beam_leg_plan(), beam_blk_plan()])


def ring_front(x, y):
    return Point(x, y).buffer(K.RING_OD / 2, 48)


def coins_front(x0, y0, n=N_COIN):
    return [box(x0 - COIN_D / 2, y0 + FLOOR_T + 0.05 + i * COIN_T, x0 + COIN_D / 2, y0 + FLOOR_T + (i + 1) * COIN_T - 0.05) for i in range(n)]


def front_bodies(u):
    """겹침·틈 검사용 몸체: 이름 → (블록, [(2D, z0, z1), ...])"""
    y1, y2, y3, ht = kin(u)
    ys = {1: y1, 2: y2, 3: y3}
    B = {}
    B["줄걸이다리"] = ("beam", [(beam_leg_plan(), 0.0, PLATE_T)])
    B["줄걸이막대"] = ("beam", [(beam_blk_plan(), 0.0, Z_BLK)])
    for yy in (YE, YE - 20.0):
        B[f"걸이고리{int(yy)}"] = ("beam", [(ring_front(BX, yy), PLATE_T, PLATE_T + 2.0)])
    B["F도르래"] = ("F", [(Point(XF, YF).buffer(RO, 96), PULLEY_BACK, PULLEY_FRONT)])
    B["F뒤고리"] = ("F", [(ring_front(XF, YF), 0.0, Z_F_BACK)])
    B["F앞고리"] = ("F", [(ring_front(XF, YF), RING2_Z[0], RING2_Z[1])])
    for k in (1, 2, 3):
        x, y = XM[k], ys[k]
        tab = Point(x, y - D_EYE).buffer(TAB_R, 48)
        B[f"{k}틀"] = (f"m{k}", [(affinity.translate(frame_shape(), x, y), Z0_M, Z0_M + T_BAR_M), (tab, Z0_M, TAB_FACE)])
        B[f"{k}도르래"] = (f"m{k}", [(Point(x, y).buffer(RO, 96), PULLEY_BACK, PULLEY_FRONT)])
        B[f"{k}앞고리"] = (f"m{k}", [(ring_front(x, y), RING2_Z[0], RING2_Z[1])])
    z0, z1 = CUP_Z
    y0 = Y_C0 + u
    cup = [(box(X_C - CUP_HW, y0, X_C + CUP_HW, y0 + FLOOR_T), z0, z1),
           (box(X_C - CUP_HW, y0, X_C - CUP_IN / 2, y0 + CUP_H), z0, z1), (box(X_C + CUP_IN / 2, y0, X_C + CUP_HW, y0 + CUP_H), z0, z1),
           (affinity.translate(ear_plan(1), X_C, y0), EAR_Z[0], EAR_Z[1]), (affinity.translate(ear_plan(-1), X_C, y0), EAR_Z[0], EAR_Z[1])]
    B["짐받침"] = ("car", cup)
    B["동전"] = ("car", [(box(X_C - COIN_D / 2, y0 + FLOOR_T, X_C + COIN_D / 2, y0 + FLOOR_T + N_COIN * COIN_T), ZR - COIN_D / 2, ZR + COIN_D / 2)])
    B["구슬"] = ("bead", [(box(HAND_X - GR_R, ht - GR_H, HAND_X + GR_R, ht), ZR - GR_R, ZR + GR_R)])
    return B


def static_bodies():
    return {"뒤판": ("S", [(box(-115, 3, 115, 173), K.BOARD_BACK, 0.0)]),
            "바닥판": ("S", [(box(-120, 0, 120, BASE_TOP), -33.0, 63.0)])}


def rope_bodies(u):
    out = {}
    for k, pts in rope_pts(u).items():
        out[f"줄{k}"] = LineString(pts).buffer(ROPE_D / 2, 8)
    for i, pts in enumerate(cord_pts(u), 1):
        out[f"짐끈{i}"] = LineString(pts).buffer(ROPE_D / 2, 8)
    return out


def _dist_pair(b1, b2):
    """두 몸체의 가장 가까운 거리(앞뒤로 겹치는 층끼리만, 앞뒤로 맞닿기만 하면 무시)"""
    best = 1e9
    for g1, a0, a1 in b1:
        for g2, c0, c1 in b2:
            if min(a1, c1) - max(a0, c0) > 1e-6:
                best = min(best, g1.distance(g2))
    return best


def min_gaps(poses):
    worst = dict()
    for u in poses:
        F = front_bodies(u)
        S = static_bodies()
        names = list(F)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if F[a][0] == F[b][0]:
                    continue
                d = _dist_pair(F[a][1], F[b][1])
                if d < worst.get((a, b), (1e9,))[0]:
                    worst[(a, b)] = (d, u)
            for s, sb in S.items():
                if a in ("짐받침", "동전") and s == "바닥판":
                    continue                                   # 쉬는 자세에서 일부러 앉아 쉰다
                d = _dist_pair(F[a][1], sb[1])
                if d < worst.get((a, s), (1e9,))[0]:
                    worst[(a, s)] = (d, u)
    return worst


# ═════════════════ 그림 ═════════════════
ROPE_COL = "#8b5a2b"


def _printed_blocks(f, u):
    """출력 부품 한 벌(앞에서 본 모양)을 자세 u 로"""
    y1, y2, y3, ht = kin(u)
    ys = {1: y1, 2: y2, 3: y3}
    f.printed(beam_front().difference(unary_union([K.fit_hole(BX, YE), K.fit_hole(BX, YE - 20.0)])))
    for i in (1, 2, 3):
        f.polyline([(XA[i], YE - BH / 2), (XA[i], YE + BH / 2)], "#6b4f2a", 0.8, dash="2 2")
    f.printed(pulley_at(XF, YF))
    f.path(ring_front(XF, YF), "#ffffff", "#c2410c", 0.9, 0.9)
    for k in (1, 2, 3):
        f.printed(frame_front(XM[k], ys[k]))
        f.printed(pulley_at(XM[k], ys[k]))
        f.path(ring_front(XM[k], ys[k]), "#ffffff", "#c2410c", 0.9, 0.9)
    return ys


def draw_assembly():
    f = K.Fig(1020, 920)
    f.at(332, 855, 4.3)
    f.text(20, 26, f"{NO:03d} 도르래 배열 — 뒤판 앞에서 본 모습(짐이 바닥판에 놓인 쉬는 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍. 점선 = 구슬을 끌어내려 짐이 올라온 자세", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("E", "O"), rows=(1, 15))
    f.path(box(xa - 6, 0, xb + 6, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 4, 2.4, "바닥판", "s", "start")
    u0, u1 = 0.0, U_MAX
    for k, pts in rope_pts(u1).items():
        f.polyline(pts, ROPE_COL, 1.0, dash="3 3")
    for pts in cord_pts(u1):
        f.polyline(pts, ROPE_COL, 0.9, dash="3 3")
    # 끈(쉬는 자세)
    for k, pts in rope_pts(u0).items():
        f.polyline(pts, ROPE_COL, 2.0)
    # 점선 자세의 구슬·받침 윤곽
    ht1 = kin(u1)[3]
    f.path(carrier_front(X_C, Y_C0 + u1), "none", "#c2410c", 0.9, 1.0, dash="3 2")
    f.path(box(HAND_X - GR_R, ht1 - GR_H, HAND_X + GR_R, ht1), "none", "#c2410c", 0.9, 1.0, dash="3 2")
    ys = _printed_blocks(f, u0)
    # 짐 받침 + 동전
    f.printed(carrier_front(X_C, Y_C0))
    for g in coins_front(X_C, Y_C0):
        f.path(g, "#cbd5e1", "#475569", 0.7)
    for pts in cord_pts(u0):
        f.polyline(pts, ROPE_COL, 1.6)
    ht0 = kin(u0)[3]
    f.printed(box(HAND_X - GR_R, ht0 - GR_H, HAND_X + GR_R, ht0))
    # 꼬치 끝
    for nm in [HOLE_F, HOLES_B[0], HOLES_B[1]]:
        x, y = K.hole(nm)
        f.skewer_end(x, y, nm, dy=-9.0 if nm == HOLES_B[1] else 7.0)
    # 화살표·치수
    f.line(HAND_X + 9, ht0, HAND_X + 9, ht1, "arr", False, True)
    f.text(HAND_X + 11, (ht0 + ht1) / 2 + 1.0, f"손 {hand_drop(u1):.0f} mm", "s", "start")
    f.text(HAND_X + 11, (ht0 + ht1) / 2 - 4.5, "끌어내려요", "s", "start")
    f.line(X_C + EAR_X[1] + 5, Y_C0 + 10, X_C + EAR_X[1] + 5, Y_C0 + 10 + u1 + 0.001, "arr", False, True)
    f.text(X_C + EAR_X[1] + 7, Y_C0 + 14, f"짐 {u1:g} mm", "s", "start")
    f.text(X_C + EAR_X[1] + 7, Y_C0 + 9, "올라와요", "s", "start")
    # 이름표
    f.label(XF + RO * 0.7, YF + RO * 0.7, 42, 158, "고정 도르래", anchor="start")
    f.label(BX - 2, YE - 16, -64, 124, "줄 걸이(줄 구멍 3개)", anchor="start")
    f.label(XM[1] + RO * 0.7, ys[1] + RO * 0.7, 46, 136, "움직도르래 1", anchor="start")
    f.label(XM[2] + RO * 0.7, ys[2] + RO * 0.7, 46, 114, "움직도르래 2", anchor="start")
    f.label(XM[3] - RO * 0.7, ys[3] + RO * 0.7, -52, 82, "움직도르래 3", anchor="end")
    f.label(X_C - 8, Y_C0 + 10, -46, 30, f"짐 받침 + 동전 {N_COIN}개", anchor="end")
    f.label((X_C + XM[3]) / 2 + 6, (Y_C0 + EAR_HY + ys[3] - D_EYE) / 2 + 4, -48, 52, "짐 끈 2개", anchor="end")
    f.label(HAND_X + GR_R, ht0 - GR_H / 2, 41, 93, "손잡이 구슬", anchor="start")
    # 범례(오른쪽)
    x0 = 670
    y = 90
    for ln in ["꼬치 자르기", f"{SK_F} mm × 1 ({HOLE_F}), {SK_B} mm × 2 ({HOLES_B[0]}·{HOLES_B[1]})", f"{SK_M} mm × 3 (움직도르래 축)",
               "", "멈춤 고리", f"2 mm × {RINGS[2]}, 4 mm × {RINGS[4]}",
               "", "끈(면실 1.5 mm)", f"줄 1 {CUT_ROPE[1]} cm · 줄 2 {CUT_ROPE[2]} cm · 줄 3 {CUT_ROPE[3]} cm", f"짐 끈 {CUT_CORD} cm × 2",
               "", "짐", f"100원 동전 {N_COIN}개",
               "", "구슬을 아래로 당기면", f"손 {hand_drop(U_MAX):.0f} mm 당길 때 짐은 {U_MAX:g} mm 올라와요",
               "(당긴 길이 : 오른 높이 = 8 : 1)"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆모습(움직도르래 2): 앞뒤 쌓기
    f.text(670, 440, "옆에서 본 움직도르래 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(700, 610, 5.2)
    f.path(box(-6, -24, 0, 24), "#e8d3b0", "#9a7b4f", 1.2)
    f.text(-3, -27.0, "뒤판", "s")
    f.printed(box(Z0_M, -D_EYE - TAB_R, Z0_M + T_BAR_M, BAR_TOP))
    f.printed(box(Z0_M + T_BAR_M, -D_EYE - TAB_R, TAB_FACE, -D_EYE + TAB_R))
    f.printed(box(PULLEY_BACK, -RO, PULLEY_FRONT, RO))
    f.printed(box(RING2_Z[0], -5, RING2_Z[1], 5), 1.0, sw=0.9)
    f.path(box(Z0_M, -1.3, Z0_M + SK_M, 1.3), "#d9b47a", "#6b4f2a", 0.9)
    f.line(ZR, -D_EYE - TAB_R - 2, ZR, RO + 3, "dim")
    f.text(ZR + 1.5, RO + 1.5, "줄 면", "s", "start")
    f.text(Z0_M + 3, BAR_TOP + 2.5, "틀", "s")
    f.text(ZR, -RO - 2.8, "도르래 10", "s")
    f.text(RING2_Z[0] + 1, -7.8, "고리 2", "s", "start")
    f.text(Z0_M + 4, -D_EYE - TAB_R - 3.5, "아랫 구멍(눈)", "s", "start")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 도르래 배열 조립")


def draw_parts():
    f = K.Fig(1020, 980)
    f.text(20, 26, f"{NO:03d} 도르래 배열 — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    s = 3.4

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 도르래 앞모습 + 옆모습
    f.at(130, 160, s)
    title(130, 70, "도르래 ×4 (모두 같아요)")
    f.printed(pulley_front())
    f.path(Point(0, 0).buffer(r_floor(), 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-RO, -RO - 3.5, RO, -RO - 3.5, f"Ø{2 * RO:.1f}", off=(0, 12))
    f.text(0, RO + 4, "점선 = 홈 바닥", "s", "middle")
    f.at(330, 190, 3.4)
    title(330, 70, "도르래 옆모습(뒷면이 아래)")
    R_B, R_O = r_floor(), r_out()
    zm = W_P / 2
    side = box(-R_O, 0, R_O, W_P)
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    f.printed(side)
    f.dimension(-R_O, -3, R_O, -3, f"Ø{2 * R_O:.1f}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W_P, "10", off=(14, 4))
    f.text(0, 14.5, f"홈 깊이 {GROOVE:g}, 홈 바닥 폭 {GW:g}", "s")
    # 움직도르래 틀
    f.at(560, 175, 4.2)
    title(560, 70, "움직도르래 틀 ×3")
    f.printed(frame_plan())
    f.text(BAR_HALF + 1.5, -2, f"축 구멍 Ø{K.FIT_D:g}", "s", "start")
    f.text(BAR_HALF + 1.5, -D_EYE - 1, "줄 구멍 Ø4(눈)", "s", "start")
    f.dimension(-BAR_HALF - 3, BAR_TOP, -BAR_HALF - 3, -D_EYE, f"{BAR_TOP + D_EYE:.1f}", off=(-14, 0))
    f.dimension(-BAR_HALF, BAR_TOP + 3, BAR_HALF, BAR_TOP + 3, f"{2 * BAR_HALF:g}", off=(0, -10))
    # 손잡이 구슬
    f.at(860, 175, 5.0)
    title(860, 70, "손잡이 구슬 ×1")
    f.printed(box(-GR_R, 0, GR_R, GR_H).difference(box(-GR_HOLE, -1, GR_HOLE, GR_H + 1)))
    f.dimension(-GR_R, -1.5, GR_R, -1.5, f"Ø{2 * GR_R:g}", off=(0, 12))
    f.dimension(GR_R + 2, 0, GR_R + 2, GR_H, f"{GR_H:g}", off=(14, 4))
    f.text(0, GR_H + 3.5, f"줄 구멍 Ø{2 * GR_HOLE:g}", "s")
    # 줄 걸이
    title(190, 340, "줄 걸이 ×1 (앞에서 본 모습)")
    g = beam_front().difference(unary_union([K.fit_hole(BX, YE), K.fit_hole(BX, YE - 20.0)]))
    f.at(200 - BX * 3.6, 440 + YE * 3.6, 3.6)
    f.printed(g)
    for i in (1, 2, 3):
        f.path(box(XA[i] - EYE_R, YE - BH / 2, XA[i] + EYE_R, YE + BH / 2), "#fde8d7", "#9a3412", 0.7)
    f.text(BX + 9, YE - 17, "다리 꼬치 구멍 2개", "s", "start")
    f.text((BLK_X[0] + BLK_X[1]) / 2, YE + BH / 2 + 3.5, "줄 구멍 Ø4 ×3 (위아래로 뚫림)", "s")
    f.dimension(BLK_X[0], YE - BH / 2 - 2, BLK_X[1], YE - BH / 2 - 2, f"{BLK_X[1] - BLK_X[0]:g}", off=(0, 12))
    f.dimension(BX - 8, YE - 20, BX - 8, YE + 6, f"{26:g}", off=(-14, 0))
    f.text(BX + 12, YE - 25, "다리 두께 6, 막대 두께 22", "s", "start")
    # 짐 받침
    title(560, 340, "짐 받침 ×1 (앞에서 본 모습)")
    f.at(610, 500, 4.0)
    f.printed(carrier_front(0, 0))
    for gg in coins_front(0, 0):
        f.path(gg, "#cbd5e1", "#475569", 0.7)
    f.dimension(-CUP_HW, -3, CUP_HW, -3, f"{2 * CUP_HW:.1f}", off=(0, 12))
    f.dimension(EAR_X[1] + 3, 0, EAR_X[1] + 3, CUP_H, f"{CUP_H:g}", off=(16, 4))
    f.text(0, -12.5, f"동전 {N_COIN}개를 쌓아요(컵 깊이 {IN_H:g})", "s")
    f.text(0, -17.5, f"앞뒤 길이도 {2 * CUP_HW:.1f}(바닥은 정사각형)", "s")
    f.text(EAR_X[1] + 2, EAR_HY + 3, "귀 구멍 Ø4", "s", "start")
    # 표
    y = 700
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_F} mm × 1  고정 도르래 축({HOLE_F})", f"{SK_B} mm × 2  줄 걸이 꼬치({HOLES_B[0]}·{HOLES_B[1]})",
              f"{SK_M} mm × 3  움직도르래 축", "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", f"2 mm × {RINGS[2]}, 4 mm × {RINGS[4]}"]),
        (440, ["뽑을 부품", "도르래 4, 움직도르래 틀 3", "줄 걸이 1, 짐 받침 1, 손잡이 구슬 1", "",
               "사서 쓰는 것", f"끈(면실 1.5 mm): 줄 1 {CUT_ROPE[1]} cm, 줄 2 {CUT_ROPE[2]} cm,", f"줄 3 {CUT_ROPE[3]} cm, 짐 끈 {CUT_CORD} cm × 2", f"100원 동전 {N_COIN}개"]),
        (790, ["구멍 크기", f"꼬치 둘레를 도는 구멍 Ø{K.TURN_D:g}", f"틀·다리의 꼭 끼는 구멍 Ø{K.FIT_D:g}", "", "줄 구멍", "Ø4 (줄 걸이는 위아래로,", "틀·귀는 앞뒤로 뚫려 있어요)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 도르래 배열 부품")


def draw_steps():
    ys = {1: YM0[1], 2: YM0[2], 3: YM0[3]}
    base = box(-60, 5.5, 60, BASE_TOP)
    beam_g = beam_front()
    beam_rings = [ring_front(BX, YE), ring_front(BX, YE - 20.0)]
    fp = pulley_at(XF, YF)
    fr = ring_front(XF, YF)
    mv = {k: unary_union([frame_front(XM[k], ys[k]), pulley_at(XM[k], ys[k]), ring_front(XM[k], ys[k])]) for k in (1, 2, 3)}
    car = carrier_front(X_C, Y_C0)
    coins = unary_union(coins_front(X_C, Y_C0))
    pts = rope_pts(0.0)
    ropes = {k: LineString(p).buffer(0.9) for k, p in pts.items()}
    cords = [LineString(p).buffer(0.8) for p in cord_pts(0.0)]
    ht0 = kin(0.0)[3]
    grip = box(HAND_X - GR_R, ht0 - GR_H, HAND_X + GR_R, ht0)
    stack_f = [("뒤판", K.BOARD_T, "board"), ("고리4", 4.0, "ring"), ("고리4", 4.0, "ring"), ("고리4", 4.0, "ring"), ("", GAP_Z, "gap"),
               ("도르래", W_P, "new"), ("", GAP_Z, "gap"), ("고리2", 2.0, "ring")]
    steps = [
        dict(cap=f"{HOLE_F} 에 {SK_F} mm, {HOLES_B[0]}·{HOLES_B[1]} 에 {SK_B} mm 꼬치를 뒤판 뒤에서 꽂아요.",
             new=[], old=[base], sk=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap=f"{HOLE_F} 꼬치에 4 mm 고리 3개를 밀어 넣고 고정 도르래를 끼운 뒤 2 mm 고리를 넣어요.",
             new=[fp, fr], old=[base], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]], stack=stack_f),
        dict(cap="줄 걸이 다리 구멍 둘을 꼬치에 끼우고, 꼬치 끝에 2 mm 고리를 1개씩 넣어요.",
             new=[beam_g] + beam_rings, old=[base, fp], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap=f"움직도르래 3개: 틀에 {SK_M} mm 꼬치와 도르래, 2 mm 고리를 끼워요. 뒤판에는 꽂지 않아요.",
             new=[mv[1], mv[2], mv[3]], old=[base, fp, beam_g], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap=f"짐 받침을 바닥판 위에 놓고 동전 {N_COIN}개를 쌓아 넣어요.",
             new=[car, coins], old=[base, fp, beam_g, mv[1], mv[2], mv[3]], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]],
             arrows=[(X_C, Y_C0 + 30, X_C, Y_C0 + 20)]),
        dict(cap="짐 끈 2개: 받침 귀 구멍과 도르래 3 의 아랫 구멍을 이어요.",
             new=cords, old=[base, fp, beam_g, mv[1], mv[2], mv[3], car, coins], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap="줄 3 과 줄 2: 걸이 구멍에서 내려와 도르래 밑을 돌아 위 도르래의 아랫 구멍에 매요.",
             new=[ropes[3], ropes[2]], old=[base, fp, beam_g, mv[1], mv[2], mv[3], car, coins] + cords, sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap="줄 1: 도르래 1 밑을 돌아 고정 도르래를 넘겨 아래로 내려, 끝에 손잡이 구슬을 달아요.",
             new=[ropes[1], grip], old=[base, fp, beam_g, mv[1], mv[2], mv[3], car, coins] + cords + [ropes[2], ropes[3]], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]]),
        dict(cap=f"구슬을 천천히 {hand_drop(U_MAX):.0f} mm 끌어내려 봐요. 짐이 {U_MAX:g} mm 올라와요.",
             old=[base, fp, beam_g, mv[1], mv[2], mv[3], car, coins, grip] + cords + [ropes[1], ropes[2], ropes[3]], sk_old=[HOLE_F, HOLES_B[0], HOLES_B[1]],
             arrows=[(HAND_X + 8, ht0, HAND_X + 8, ht0 - hand_drop(U_MAX)), (X_C + EAR_X[1] + 5, Y_C0 + 8, X_C + EAR_X[1] + 5, Y_C0 + 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 도르래 배열 — 만드는 순서", steps,
                        cols=("E", "O"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 무게(출력 부품, 채움 20%·벽 3겹 → 꽉 찬 것의 약 60%) ═════════════════
FILL = 0.60
PLA = 1.24


def mass(m):
    return vol(m) / 1000.0 * PLA * FILL


def weights():
    w = {}
    ring2 = mass(ring_at(0, 0, 0, 2.0))
    one = mass(pulley_print()) + mass(mover_frame_print()) + ring2
    w[1] = w[2] = w[3] = one
    w["car"] = mass(carrier_local())
    w["coins"] = N_COIN * COIN_G
    w["grip"] = mass(grip_print())
    return w


# ═════════════════ 검사 ═════════════════
_KO_PAIRS = [("줄걸이다리", "줄 걸이 다리"), ("줄걸이막대", "줄 걸이 막대"), ("F앞고리", "고정 도르래 앞 고리"), ("F뒤고리", "고정 도르래 뒤 고리"), ("F도르래", "고정 도르래"),
            ("짐받침", "짐 받침"), ("짐끈", "짐 끈 ")]


def _ko(nm):
    """검사 글에 쓰는 몸체 이름을 학생 말로"""
    import re
    for a, b in _KO_PAIRS:
        nm = nm.replace(a, b)
    nm = re.sub(r"^걸이고리\d+$", "줄 걸이 꼬치 고리", nm)
    nm = re.sub(r"^(\d)틀$", r"움직도르래 \1 의 틀", nm)
    nm = re.sub(r"^(\d)도르래$", r"움직도르래 \1 의 도르래", nm)
    nm = re.sub(r"^(\d)앞고리$", r"움직도르래 \1 의 앞 고리", nm)
    nm = re.sub(r"^줄(\d)$", r"줄 \1", nm)
    return nm


def _wa(nm):
    """이름 뒤에 붙일 「와/과」"""
    nm = _ko(nm)
    c = nm[-1]
    if c.isdigit():
        return nm + (" 와" if c in "2459" else " 과")
    if "가" <= c <= "힣":
        return nm + ("과" if (ord(c) - 0xAC00) % 28 else "와")
    return nm + "와"


_WALL_KO = dict(틀_꼬치구멍둘레="움직도르래 틀의 꼬치 구멍 둘레", 틀_위="움직도르래 틀의 윗부분", 눈_둘레="줄 매는 눈 둘레", 도르래_허브="도르래 가운데 굵은 부분", 도르래_날="도르래 홈 옆 날",
                걸이다리_둘레="줄 걸이 다리 구멍 둘레", 걸이_구멍사이="줄 걸이의 구멍 사이", 걸이_끝="줄 걸이의 끝", 걸이_앞="줄 걸이 구멍 앞쪽", 컵_벽="컵 벽", 컵_바닥="컵 바닥",
                귀_옆="받침 귀 안쪽", 귀_바깥="받침 귀 바깥쪽", 귀_위="받침 귀 위쪽", 구슬_둘레="손잡이 구슬 구멍 둘레")


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def check():
    rows = []
    poses = [U_MAX * i / 6 for i in range(7)]
    y1_0, y2_0, y3_0, ht_0 = kin(0.0)
    y1_1, y2_1, y3_1, ht_1 = kin(U_MAX)
    rise = {3: y3_1 - y3_0, 2: y2_1 - y2_0, 1: y1_1 - y1_0}
    hand = ht_0 - ht_1
    # 1. 줄 길이가 변하지 않게 풀었고, 올라가는 비가 1 : 2 : 4 : 8 인가
    lens = [{k: rope_len_of(p) for k, p in rope_pts(u).items()} for u in poses]
    dl = {k: max(abs(l[k] - lens[0][k]) for l in lens) for k in (1, 2, 3)}
    rows.append(K.row("줄 길이가 늘거나 줄지 않음", all(v < 0.05 for v in dl.values()),
                      f"짐 높이를 7곳으로 바꿔 가며 잰 줄 길이 변화: 줄 1 {dl[1]:.3f}, 줄 2 {dl[2]:.3f}, 줄 3 {dl[3]:.3f} mm"))
    rows.append(K.row("움직임이 모델과 맞음(짐 1 : 도르래 2 가 2 : 도르래 1 이 4 : 손 8)",
                      all(abs(rise[k] / U_MAX - 2 ** (3 - k)) < 0.01 for k in (1, 2, 3)) and abs(hand / U_MAX - 8) < 0.01,
                      f"짐 {U_MAX:g} mm 오를 때 도르래 3 {rise[3]:.2f}(= {rise[3] / U_MAX:.1f} 배)·도르래 2 {rise[2]:.2f}(= {rise[2] / U_MAX:.1f} 배)·"
                      f"도르래 1 {rise[1]:.2f}(= {rise[1] / U_MAX:.1f} 배)·손(구슬) {hand:.1f} mm 내려감(= {hand / U_MAX:.1f} 배). 모델 값 1·2·4·8"))
    # 2. 줄 걸이대로 세어 본 힘과 거리: 줄마다 움직도르래를 받치는 가닥 수
    cnt = {}
    for k, p in rope_pts(0.0).items():
        left = abs(p[0][0] - (XM[k] - RC)) < 1e-9 and abs(p[0][0] - p[1][0]) < 1e-9
        rx = XM[k] + RC
        right = (abs(p[-1][0] - rx) < 1e-9) if k > 1 else any(abs(q[0] - rx) < 1e-9 and q[1] >= YF - 1e-9 for q in p)
        cnt[k] = int(left) + int(right)
    gain_f = 1
    for k in (1, 2, 3):
        gain_f *= cnt[k]
    rows.append(K.row("줄 걸이대로 따진 이득: 가닥 2 × 2 × 2 = 8",
                      all(v == 2 for v in cnt.values()) and gain_f == 8 and abs(hand / U_MAX - gain_f) < 0.01,
                      f"움직도르래 1·2·3 을 받치는 줄 가닥 {cnt[1]}·{cnt[2]}·{cnt[3]}개예요. 줄 힘은 짐의 1/{cnt[3]}, 그 줄이 또 1/{cnt[2]}, 또 1/{cnt[1]} 로 줄어 "
                      f"손의 힘은 짐의 1/{gain_f}. 거리는 거꾸로 {gain_f} 배: 짐이 1 mm 오를 때 구슬은 {hand / U_MAX:.1f} mm 끌어내려요. 힘 × 거리(일의 양)는 같아요"))
    # 3. 짐 무게와 손에 드는 힘(블록 무게가 낮추는 몫 포함)
    w = weights()
    L_load = w["coins"] + w["car"]
    T3 = (L_load + w[3]) / 2
    T2 = (T3 + w[2]) / 2
    T1 = (T2 + w[1]) / 2
    ideal = L_load / 8
    rows.append(K.row("짐이 블록 무게보다 충분히 무거움", L_load >= 4.0 * (T1 - ideal) * 1.0 and T1 > 0,
                      f"짐 {L_load:.0f} g(동전 {N_COIN}개 {w['coins']:.0f} g + 받침 {w['car']:.0f} g). 움직도르래 한 벌 {w[1]:.1f} g 씩. "
                      f"줄 3·2·1 의 당김 {T3:.0f}·{T2:.0f}·{T1:.1f} g 이고, 손의 힘은 {T1:.1f} g 이에요(마찰 없을 때). 블록이 없다면 {ideal:.1f} g 이니 짐 {L_load:.0f} g 을 약 {L_load / T1:.1f}배 줄여서 드는 셈이에요"))
    # 4. 줄이 홈을 안 벗어나고 도르래가 헛돌지 않음(마찰로 돌린다)
    mu_rope, mu_bear, r_b = 0.30, 0.40, K.TURN_D / 2
    need = 1 + 2 * mu_bear * r_b / RC                                      # 베어링 마찰을 이기려면 두 가닥 힘의 비가 이만큼 필요
    cap = math.exp(mu_rope / math.sin(math.radians(45)) * math.pi)         # V 홈에 반 바퀴 감긴 줄이 버티는 비
    rows.append(K.row("줄이 도르래 홈에서 헛돌지 않음", cap >= 1.5 * need,
                      f"반 바퀴 감은 줄이 미끄러지기 전까지 버티는 힘의 비 {cap:.2f}(마찰이 얼마나 센지 나타내는 수 {mu_rope}, V 홈 45°), 꼬치 둘레 마찰을 이기려고 필요한 비 {need:.2f}. 여유 {cap / need:.1f}배"))
    # 5. 줄이 홈을 잡음
    rows.append(K.row("줄 홈 깊이 2 mm 이상", GROOVE >= 2.0 and GROOVE >= ROPE_D and (RC + ROPE_D / 2) < r_out()
                      and ROPE_D / 2 * (math.sqrt(2) - 1) >= GW / 2,
                      f"홈 깊이 {GROOVE:g} mm, 줄 {ROPE_D} mm, 홈 바닥 폭 {GW:g}, 날 두께 {(W_P - GW - 2 * GROOVE) / 2:.1f} mm"))
    # 6. 곧은 가닥이 모두 수직
    tilt = 0.0
    for u in poses:
        for k, p in rope_pts(u).items():
            for a, b in zip(p, p[1:]):
                if abs(a[0] - b[0]) < 1e-9:
                    continue
                if abs(a[1] - b[1]) > 1.5 * 2 * math.pi * RC / 14:     # 호의 작은 토막이 아닌 곧은 가닥
                    tilt = max(tilt, math.degrees(math.atan2(abs(b[0] - a[0]), abs(b[1] - a[1]))))
    rows.append(K.row("곧은 줄 가닥이 수직", tilt < 0.5, f"가닥이 수직에서 가장 많이 기운 각 {tilt:.2f}°(도르래를 반지름씩 옆으로 밀어 걸어서 모두 수직)"))
    # 7. 겹침·틈: 여러 자세(블록끼리, 무대와)
    gaps = min_gaps(poses)
    worst_name, (worst_d, worst_u) = min(gaps.items(), key=lambda kv: kv[1][0])
    rows.append(K.row("부품 사이 틈 0.8 mm 이상(짐 높이 7곳)", worst_d >= 0.8,
                      f"가장 좁은 곳 {worst_d:.2f} mm: {_wa(worst_name[0])} {_ko(worst_name[1])} 사이(짐이 {worst_u:.2f} mm 올랐을 때)"))
    # 8. 줄이 다른 부품에 안 닿음(자기와 이어진 부품 제외)
    own = {"줄1": ("줄걸이다리", "줄걸이막대", "1도르래", "1틀", "F도르래", "구슬"),
           "줄2": ("줄걸이다리", "줄걸이막대", "2도르래", "2틀", "1틀"),
           "줄3": ("줄걸이다리", "줄걸이막대", "3도르래", "3틀", "2틀"),
           "짐끈1": ("3틀", "짐받침", "동전"), "짐끈2": ("3틀", "짐받침", "동전")}
    rb_worst, rb_where = 1e9, ""
    for u in poses:
        F = front_bodies(u)
        S = static_bodies()
        for rn, rg in rope_bodies(u).items():
            for nm, (blk, items) in list(F.items()) + list(S.items()):
                if nm in own[rn]:
                    continue
                for g, z0, z1 in items:
                    if min(ZR + ROPE_D / 2, z1) - max(ZR - ROPE_D / 2, z0) > 1e-6:
                        d = rg.distance(g)
                        if d < rb_worst:
                            rb_worst, rb_where = d, f"{_wa(rn)} {_ko(nm)} 사이(짐이 {u:.2f} mm 올랐을 때)"
    rows.append(K.row("줄이 다른 부품에 안 쓸림", rb_worst >= 0.5, f"줄 가장자리와 가장 가까운 부품 {rb_worst:.2f} mm: {rb_where}"))
    # 9. 줄이 매이는 구멍
    rows.append(K.row("줄 매는 구멍", TAB_R - EYE_R >= 2.0 and EYE_R * 2 >= 3.5,
                      f"구멍 Ø{2 * EYE_R:g}(줄 {ROPE_D} mm 한 가닥 + 매듭), 틀 눈 둘레 살 {TAB_R - EYE_R:.1f} mm, 눈 가운데는 도르래 가운데 아래 {D_EYE:.1f} mm. "
                      f"줄 걸이: 구멍 사이 간격 {RC:g}(구멍 사이 살 {RC - 2 * EYE_R:g}), 막대 끝 살 {BLK_X[1] - XA[1] - EYE_R:.1f}"))
    # 10. 줄 길이(자르는 길이)
    ok_c = all(CUT_ROPE[k] * 10 >= _RL[k] + BH + 60 for k in (1, 2, 3)) and CUT_CORD * 10 >= _CL + 60
    rows.append(K.row("끈 길이", ok_c,
                      f"쉬는 자세 줄 1 {_RL[1]:.0f}·줄 2 {_RL[2]:.0f}·줄 3 {_RL[3]:.0f}·짐 끈 {_CL:.0f} mm(+ 걸이 구멍 {BH:g}) + 매듭 여유를 더해 "
                      f"{CUT_ROPE[1]}·{CUT_ROPE[2]}·{CUT_ROPE[3]} cm, 짐 끈 {CUT_CORD} cm 로 자르고 맞춘 뒤 남는 끈은 잘라요"))
    # 11. 앞뒤(z) 쌓기
    ok_z = (abs(PULLEY_BACK + W_P / 2 - ZR) < 1e-9 and abs(Z0_M + T_BAR_M + GAP_Z - PULLEY_BACK) < 1e-9
            and abs(Z_F_BACK + GAP_Z - PULLEY_BACK) < 1e-9 and abs(3 * 4.0 - Z_F_BACK) < 1e-9
            and abs(ZR - ROPE_D / 2 - TAB_FACE) < 1e-9 and abs(EAR_Z[1] - TAB_FACE) < 1e-9 and Z_BLK - (ZR + EYE_R) >= 2.0 - 1e-9)
    rows.append(K.row("앞뒤 쌓기가 맞음(모든 도르래 홈 가운데가 한 면)", ok_z,
                      f"뒤판 앞면에서 앞으로 잰 거리(mm)로 말해요. 틀 뒷면 {Z0_M:g}~{Z0_M + T_BAR_M:g}, 도르래 {PULLEY_BACK:g}~{PULLEY_FRONT:g}, 앞 고리 {RING2_Z[0]:g}~{RING2_Z[1]:g}. 고정 도르래는 뒤 고리 4 mm × 3 으로 0~{Z_F_BACK:g} 에 앉힘. "
                      f"눈 돌기·귀 앞면 {TAB_FACE:g}(줄 면 {ZR:g} 에서 줄 반지름만큼 앞), 줄 걸이 막대 앞면 {Z_BLK:g}(구멍 가운데 {ZR:g} 앞 살 {Z_BLK - ZR - EYE_R:.1f})"))
    # 12. 꼬치
    hxf, hyf = K.hole(HOLE_F)
    hb = [K.hole(h) for h in HOLES_B]
    on = (abs(hxf - XF) < 1e-9 and abs(hyf - YF) < 1e-9 and abs(hb[0][0] - BX) < 1e-9 and abs(hb[0][1] - YE) < 1e-9
          and abs(hb[1][0] - BX) < 1e-9 and abs(hb[1][1] - (YE - 20.0)) < 1e-9)
    tip_f, tip_b, tip_m = SK_F + SK_BACK, SK_B + SK_BACK, Z0_M + SK_M
    rows.append(K.row("꼬치가 뒤판 구멍 위, 뒤판 밖으로 나온 길이(외팔) 40 mm 이내, 고리보다 앞으로 나옴",
                      on and tip_f <= 40 and tip_f >= RING2_Z[1] + 1.0 and tip_b >= PLATE_T + 2.0 + 0.5 and tip_m >= RING2_Z[1] + 0.5
                      and all(l % 5 == 0 for l in (SK_F, SK_B, SK_M)),
                      f"고정 도르래 {HOLE_F} {SK_F} mm: 뒤판 앞으로 {tip_f:g} mm(앞 고리보다 {tip_f - RING2_Z[1]:.1f} mm 앞). "
                      f"줄 걸이 꼬치 {HOLES_B[0]}·{HOLES_B[1]} {SK_B} mm: 앞 끝 {tip_b:g}(다리 판 앞면 {PLATE_T:g} + 고리 2 mm 보다 {tip_b - PLATE_T - 2:.1f} mm 앞). "
                      f"움직도르래 {SK_M} mm: 앞 끝 {tip_m:g}(앞 고리 앞면 {RING2_Z[1]:g}보다 {tip_m - RING2_Z[1]:.1f} mm 앞)"))
    # 13. 살 두께
    walls = dict(틀_꼬치구멍둘레=BAR_HALF - K.FIT_D / 2, 틀_위=BAR_TOP - K.FIT_D / 2, 눈_둘레=TAB_R - EYE_R, 도르래_허브=r_floor() - K.TURN_D / 2,
                 도르래_날=(W_P - GW - 2 * GROOVE) / 2, 걸이다리_둘레=6.0 - K.FIT_D / 2, 걸이_구멍사이=RC - 2 * EYE_R, 걸이_끝=BLK_X[1] - XA[1] - EYE_R,
                 걸이_앞=Z_BLK - ZR - EYE_R, 컵_벽=WALL, 컵_바닥=FLOOR_T, 귀_옆=EAR_HX - EYE_R - EAR_X[0], 귀_바깥=EAR_X[1] - EAR_HX - EYE_R,
                 귀_위=CUP_H + 10.0 - EAR_HY - EYE_R, 구슬_둘레=GR_R - GR_HOLE)
    wm = min(walls.values())
    wn = _WALL_KO[min(walls, key=walls.get)]
    rows.append(K.row("살 두께 2 mm 이상", wm >= K.MIN_WALL - 1e-9, f"가장 얇은 곳 {wm:.2f} mm({wn})"))
    # 14. 받침 없이 뽑음 / 귀 비스듬
    ear_slope = (EAR_X[1] - EAR_X[0]) / 8.0
    rows.append(K.row("받침 없이 뽑음(서포트 필요 없음)", ear_slope >= 1.0 - 1e-9,
                      f"도르래·틀·줄 걸이는 뒷면을 바닥에 놓고 위로 쌓아 올려요. 짐 받침은 컵 바닥을 바닥에 놓고, 귀 밑면은 45° 로 비스듬히 받쳐 올라가요. 구슬은 세워서 뽑아요"))
    # 15. 동전이 들어가는가
    rows.append(K.row("동전 컵", CUP_IN >= COIN_D + 1.2 and IN_H >= N_COIN * COIN_T + 1.5,
                      f"컵 안쪽은 {CUP_IN:g} × {CUP_IN:g} mm 라 100원(지름 {COIN_D:g} mm)보다 넓어요. 동전 {N_COIN}개를 쌓은 높이 {N_COIN * COIN_T:.1f} mm 는 컵 깊이 {IN_H:g} mm 보다 낮아요"))
    # 16. 짐 끈이 귀를 당기는 각과 받침이 기울지 않음
    ct = cord_pts(0.0)
    ang = math.degrees(math.atan2(abs(ct[0][1][0] - ct[0][0][0]), ct[0][0][1] - ct[0][1][1]))
    sym = abs((ct[0][0][0] - ct[0][1][0]) + (ct[1][0][0] - ct[1][1][0])) < 1e-9 and abs(X_C - XM[3]) < 1e-9
    rows.append(K.row("짐 끈이 받침을 곧게 들어 올림", sym and ang < 60.0,
                      f"끈 두 가닥이 수직에서 {ang:.0f}° 벌어져 양옆 귀를 당겨요. 받침 가운데가 움직도르래 3 가운데와 같은 세로 줄이라 옆으로 기울지 않아요. 끈 한 가닥이 받는 힘 {L_load / 2 / math.cos(math.radians(ang)):.0f} g"))
    # 17. 바닥 정지·구슬 여유·짐 올림
    gb = ht_1 - GR_H
    rows.append(K.row("바닥 정지·구슬 여유", abs(Y_C0 - BASE_TOP) < 1e-9 and gb >= BASE_TOP + 20.0,
                      f"짐 받침이 바닥판 윗면(높이 {BASE_TOP:g} mm)에 앉아 쉬어요. 구슬을 끝까지 당겼을 때 구슬 아래 {gb:.1f} mm(바닥판 위 {gb - BASE_TOP:.1f} mm)"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('022-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 18. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판 구멍 좌표, z 뒤판 앞면에서 앞으로, 뒤판 z −6~0)."""
    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def sk_free(x, y, z0, ln):
        return mf.Manifold.cylinder(ln, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, z0))

    fx, fy = K.hole(HOLE_F)
    ring4 = lambda x, y, z0: ring_at(x, y, z0, 4.0)
    ring2 = lambda x, y, z0: ring_at(x, y, z0, 2.0)
    ropes = rope_pts(0.0)
    # 줄 1·2·3 은 걸이 막대의 위까지 이어 그린다(구멍을 지나 위에서 매듭)
    top = YE + BH / 2
    rp = {k: [(XA[k], top)] + ropes[k] for k in (1, 2, 3)}
    cords = cord_pts(0.0)
    steps = [
        dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래가 보이는 앞쪽에서 만들어요.", add=[]),
        dict(text=f"고정 도르래부터 만들어요. 뒤판 뒤에서 {HOLE_F} 구멍에 {SK_F} mm 꼬치, {HOLES_B[0]}·{HOLES_B[1]} 구멍에 {SK_B} mm 꼬치를 뒤 끝이 뒤판 뒷면과 나란하게 꼭 끼워요. "
                  f"{HOLE_F} 꼬치에는 4 mm 고리 3개를 뒤판까지 밀어 넣고, 도르래를 끼운 뒤 2 mm 고리를 앞에 넣어요.",
             add=[dict(kind="skewer", len=SK_F, at=HOLE_F, solid=sk(HOLE_F, SK_F + SK_BACK)),
                  dict(kind="skewer", len=SK_B, at=HOLES_B[0], solid=sk(HOLES_B[0], SK_B + SK_BACK)),
                  dict(kind="skewer", len=SK_B, at=HOLES_B[1], solid=sk(HOLES_B[1], SK_B + SK_BACK)),
                  dict(kind="ring", t=4, solid=ring4(fx, fy, 0.0)), dict(kind="ring", t=4, solid=ring4(fx, fy, 4.0)), dict(kind="ring", t=4, solid=ring4(fx, fy, 8.0)),
                  dict(kind="print", file="022-pulley.stl", solid=pulley_asm(XF, YF)),
                  dict(kind="ring", t=2, solid=ring2(fx, fy, RING2_Z[0]))]),
        dict(text=f"줄 걸이의 다리 구멍 둘을 {HOLES_B[0]}·{HOLES_B[1]} 꼬치에 끼워 뒤판에 붙이고, 꼬치 앞 끝에 2 mm 고리를 1개씩 넣어요.",
             add=[dict(kind="print", file="022-beam.stl", solid=beam_print()),
                  dict(kind="ring", t=2, solid=ring2(BX, YE, PLATE_T)), dict(kind="ring", t=2, solid=ring2(BX, YE - 20.0, PLATE_T))]),
        dict(text=f"움직도르래 1·2 를 만들어요. 틀 가운데 구멍에 {SK_M} mm 꼬치를 뒷면과 나란히 끼우고, 도르래와 2 mm 고리를 차례로 끼워요. "
                  "움직도르래는 뒤판에 꽂지 않고 줄에 매달려요(그림은 쉬는 자리에 띄워 놓은 모습이에요).",
             add=[dict(kind="print", file="022-mover.stl", solid=mover_frame_asm(k, 0.0)) for k in (1, 2)]
                 + [dict(kind="skewer", len=SK_M, solid=sk_free(XM[k], YM0[k], Z0_M, SK_M)) for k in (1, 2)]
                 + [dict(kind="print", file="022-pulley.stl", solid=mover_pulley_asm(k, 0.0)) for k in (1, 2)]
                 + [dict(kind="ring", t=2, solid=ring2(XM[k], YM0[k], RING2_Z[0])) for k in (1, 2)]),
        dict(text=f"움직도르래 3 도 같게 만들어요. 그리고 짐 받침을 바닥판 위에 올려 동전 {N_COIN}개를 쌓아 넣어요.",
             add=[dict(kind="print", file="022-mover.stl", solid=mover_frame_asm(3, 0.0)),
                  dict(kind="skewer", len=SK_M, solid=sk_free(XM[3], YM0[3], Z0_M, SK_M)),
                  dict(kind="print", file="022-pulley.stl", solid=mover_pulley_asm(3, 0.0)),
                  dict(kind="ring", t=2, solid=ring2(XM[3], YM0[3], RING2_Z[0])),
                  dict(kind="print", file="022-carrier.stl", solid=carrier_asm(0.0)),
                  dict(kind="buy", label=f"100원 동전 {N_COIN}개(쌓아서)", solid=coin_stack(0.0))]),
        dict(text="짐 끈 2개로 받침 귀 구멍과 움직도르래 3 의 아랫 구멍을 이어요. 구멍에 앞에서 꿰어 뒤에서 매듭지어요.",
             add=[dict(kind="buy", label=f"끈(면실 1.5 mm) 짐 끈: {CUT_CORD} cm", solid=rope_solid(cords[0])),
                  dict(kind="buy", label=f"끈(면실 1.5 mm) 짐 끈: {CUT_CORD} cm", solid=rope_solid(cords[1]))]),
        dict(text="줄 3 과 줄 2 를 걸어요. 걸이 구멍에 아래에서 위로 꿰어 위에서 매듭짓고, 도르래 밑을 돌려 위 도르래의 아랫 구멍에 매요. 도르래를 쉬는 높이로 들고 팽팽히 맞춰요.",
             add=[dict(kind="buy", label=f"끈(면실 1.5 mm) 줄 3: {CUT_ROPE[3]} cm", solid=rope_solid(rp[3])),
                  dict(kind="buy", label=f"끈(면실 1.5 mm) 줄 2: {CUT_ROPE[2]} cm", solid=rope_solid(rp[2]))]),
        dict(text="줄 1 을 걸어요. 도르래 1 밑을 돌려 위로 올려 고정 도르래를 넘겨 아래로 내리고, 끝을 손잡이 구슬에 꿰어 매요.",
             add=[dict(kind="buy", label=f"끈(면실 1.5 mm) 줄 1: {CUT_ROPE[1]} cm", solid=rope_solid(rp[1])),
                  dict(kind="print", file="022-grip.stl", solid=grip_asm(0.0))]),
        dict(text=f"손잡이 구슬을 아래로 천천히 당겨 봐요. {hand_drop(U_MAX):.0f} mm 끌어내리면 짐이 {U_MAX:g} mm 올라와요.", add=[]),
    ]
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=steps)
