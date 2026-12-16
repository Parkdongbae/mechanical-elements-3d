# 042 엇각 기어 (1) (구멍판·출력만으로) — 비스듬한 이(헬리컬) 기어가, 축이 30° 돌아간 곧은 이 기어를 돌린다.
# 따라 만든 3D 모델: src/mm507/models/m042.ts, 설계표 docs/mm507-sheets/042.md
#
# 모델: 위 기어 A(18이, 이가 축에서 30° 기울어진 헬리컬, 이직각 모듈 0.04 = 2 mm, 폭 0.2 = 10 mm)는 가로축,
#       아래 기어 B(20이, 곧은 이, 모듈 2 mm, 폭 11 mm)는 축이 A 축에서 30° 돌아간 가로축. 두 축의 공통 수직선은 세로(y),
#       축 사이 거리 = 피치 반지름 합 20.785 + 20 = 40.785 mm. 속도 비 −18/20 = −0.9.
# 여기서는 모델 전체를 세로축(y)으로 돌려(축 사이각·거리·위아래 배치는 그대로) A 축이 뒤판에 수직이 되게 했어요.
#   A: 뒤판 K10 꼬치 둘레를 도는 헬리컬 기어(손잡이 팔 한 몸). 뒤에 두꺼운 고리 3개를 깔아 앞으로 띄움.
#   B: 축이 앞쪽으로 갈수록 왼쪽으로 30° 기운 곧은 이 기어 + 굴대(Ø6, 한 몸). 받침(뒤판에 L4·L5 꼬치로 고정)의
#      기운 굴대 구멍(Ø6.4, 한쪽 틈 0.2)에 들어가고, 받침 옆에서 꽂는 가로 꼬치가 굴대 홈에 걸려 빠지지 않아요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# B 자체 좌표(a, b, w): w = B 축(앞쪽 +, 세계 방향 U), b = 세계 y, a = E1(가로, 세계 방향 E1). 원점 = B 가운데.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 42
NAME = "엇각 기어 (1)"
MODEL = "m042"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_SIGMA = 30.0                               # 축 사이각(도)
MODEL_MN = 0.04 * K.UNIT                         # 이직각 모듈 2.0
MODEL_ZA, MODEL_ZB = 18, 20
MODEL_RPA = MODEL_ZA * MODEL_MN / math.cos(MODEL_SIGMA * DEG) / 2    # 20.785
MODEL_RPB = MODEL_ZB * MODEL_MN / 2                                  # 20.0
MODEL_C = (2.1157 - 1.30) * K.UNIT               # 모델 두 중심 높이 차 40.785
MODEL_FA, MODEL_FB = 0.2 * K.UNIT, 0.22 * K.UNIT  # 이 폭 10, 11

# ═════════════════ 기어 치수 ═════════════════
SIGMA = 30.0                                     # 축 사이각(도) = A 이의 기울기(헬릭스각)
BETA = 30.0
MN = 2.0                                         # 이직각 모듈(두 기어 같음)
ZA, ZB = MODEL_ZA, MODEL_ZB
MTA = MN / math.cos(BETA * DEG)                  # A 단면 모듈 2.309
RPA = ZA * MTA / 2                               # 20.785
RPB = ZB * MN / 2                                # 20.0
C_DIST = RPA + RPB                               # 40.785
ALPHA_N = 20.0                                   # 이직각 압력각(두 기어 같음)
ALPHA_TA = math.degrees(math.atan(math.tan(ALPHA_N * DEG) / math.cos(BETA * DEG)))   # A 단면 압력각 22.8°
ADD = 1.0 * MN                                   # 이끝 높이
DED = 1.25 * MN                                  # 이뿌리 깊이
RAA, RFA = RPA + ADD, RPA - DED
RAB, RFB = RPB + ADD, RPB - DED
BL_N = 0.25                                      # 이 두께에서 뺀 양(이직각, 기어마다)
BL_TA = BL_N / math.cos(BETA * DEG)              # A 단면에서 뺀 양
FA, FB = MODEL_FA, MODEL_FB                      # 이 폭 10, 11
TWIST_A = -math.degrees(math.tan(BETA * DEG) * FA / RPA)   # A 가 앞면까지 비틀린 각(앞에서 보아 시계, −15.9°)
N_DIV = 24

# ═════════════════ 자리 ═════════════════
HA = "K10"                                       # A 꼬치 구멍
PA = K.hole(HA)                                  # (0, 110)
ZC = 17.5                                        # 두 기어 가운데의 앞뒤 자리(공통 수직선)
ZA0 = ZC - FA / 2                                # A 뒷면 12.5
CB = (PA[0], PA[1] - C_DIST, ZC)                 # B 가운데 (0, 69.215, 17.5)
U = (-math.sin(SIGMA * DEG), 0.0, math.cos(SIGMA * DEG))     # B 축 방향(앞으로 갈수록 왼쪽)
E1 = (math.cos(SIGMA * DEG), 0.0, math.sin(SIGMA * DEG))     # B 면 안의 가로 방향


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def to_b(m):
    """B 자체 좌표(a, b, w) 입체 → 세계"""
    return tf(m, [[E1[0], 0, U[0], CB[0]], [E1[1], 1, U[1], CB[1]], [E1[2], 0, U[2], CB[2]]])


def b_local(p):
    """세계 점 → B 자체 좌표 (a, b, w)"""
    d = (p[0] - CB[0], p[1] - CB[1], p[2] - CB[2])
    return (d[0] * E1[0] + d[2] * E1[2], d[1], d[0] * U[0] + d[2] * U[2])


# ═════════════════ 이 모양 ═════════════════
@lru_cache(None)
def outline_a(bl=BL_TA):
    """A 단면(축에 수직) 이 모양: 이직각 압력각 20° 가 되게 단면 압력각 22.8°"""
    return K.CM.involute_gear(ZA, MTA, alpha=ALPHA_TA, s=math.pi * MTA / 2 - bl, ra=RAA, rf=RFA, n_flank=16)


@lru_cache(None)
def outline_b(bl=BL_N):
    return K.CM.involute_gear(ZB, MN, alpha=ALPHA_N, s=math.pi * MN / 2 - bl, ra=RAB, rf=RFB, n_flank=16)


def phi_a(z):
    """A 가운데 면(z = FA/2)에서 잰, 높이 z(뒷면 0) 단면이 돌아간 각(도, 앞에서 보아 반시계 +)"""
    return TWIST_A * (z - FA / 2) / FA


@lru_cache(None)
def teeth_a():
    """A 이 몸(뽑는 자세 = 조립 자세: 뒷면 z 0, 앞면 FA), 가운데 구멍 없음"""
    base = affinity.rotate(outline_a(), phi_a(0.0), origin=(0, 0))
    return K.CM.cross_section(base).extrude(FA, n_divisions=N_DIV - 1, twist_degrees=TWIST_A)


@lru_cache(None)
def teeth_b():
    """B 이 몸(자체 좌표, w −FB/2 ~ FB/2), 가운데 구멍 없음"""
    return K.prism(outline_b(), -FB / 2, FB / 2)


def a_world(m_local, th):
    """A 자체(뒷면 z 0) → 세계, 앞에서 보아 반시계 th 도"""
    return m_local.rotate((0.0, 0.0, th)).translate((PA[0], PA[1], ZA0))


def b_world(m_local, be, shift=(0.0, 0.0, 0.0)):
    """B 자체 → 세계, B 축 둘레로 be 도(앞에서 보아 반시계 +)"""
    return to_b(m_local.rotate((0.0, 0.0, be))).translate(shift)


def revolve_rw(pts, seg=96):
    """(반지름, 높이) 다각형을 높이 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(K.CM.cross_section(Polygon(pts)), seg)


# ═════════════════ 기어 A + 손잡이 팔(한 몸) ═════════════════
HUB_R = 9.0                                      # 기어 가운데 살(바퀴살이 모이는 곳)
RIM_W = 4.5                                      # 이뿌리 안쪽 테 두께
SPOKE_W = 10.0
N_SPOKE = 4
ARM_W, ARM_L, PAD_R = 9.0, 19.0, 5.5             # 손잡이 꼬치 구멍은 축에서 19 mm(팔 폭은 바퀴살보다 1 mm 좁게)
ARM_T = 6.0                                      # 팔 두께
ARM_HUB_R = 8.0
R_LIFT = 13.5                                    # 이 반지름 밖에서는 팔 아랫면이 45° 로 들려요(B 의 앞쪽 이를 넘어가게). 15.5 이면 A 가 꼬치에서 기울 때 B 에 닿았어요
KNOB_FLOOR = 2.0
KNOB_DEPTH = 6.0                                 # 손잡이 꼬치가 박히는 깊이
KNOB_LEN = 25
ARM_DIR = 90.0 + phi_a(FA)                       # 앞면에서 바퀴살 하나와 같은 방향(A 자체 좌표, 도)
ZF = FA                                          # A 자체 좌표에서 앞면 높이


def spoke_windows(rf, rim, hub_r, deg0):
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, rf + 2, SPOKE_W / 2), deg0 + 360.0 * k / N_SPOKE, origin=(0, 0)) for k in range(N_SPOKE)])
    wins = circ(rf - rim, 128).difference(circ(hub_r, 64)).difference(spokes)
    return wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


@lru_cache(None)
def plan_a(hole=True):
    """A 가운데 면의 단면(이 + 바퀴살 창 + 꼬치 도는 구멍)"""
    g = outline_a().difference(spoke_windows(RFA, RIM_W, HUB_R, 90.0))
    return g.difference(K.turn_hole()) if hole else g


def under_z(r):
    """팔 아랫면 높이(A 자체 좌표)"""
    return ZF + max(0.0, r - R_LIFT)


R_HOLE_OUT = ARM_L + K.FIT_D / 2
KNOB_Z0 = under_z(R_HOLE_OUT) + KNOB_FLOOR      # 손잡이 꼬치 구멍 바닥(A 자체 좌표)
PAD_TOP = KNOB_Z0 + KNOB_DEPTH                  # 손잡이 돋을 맨 위
HUB_TOP = ZF + ARM_T                            # 팔 가운데 윗면


@lru_cache(None)
def arm_local(hole=True):
    """손잡이 팔(A 자체 좌표). 팔은 +x 방향으로 그린 뒤 ARM_DIR 로 돌려요"""
    big = 60.0
    e = 0.02                                     # 기어 앞면과 같은 높이 면이 겹치지 않게 조금 묻어요
    above = revolve_rw([(0, ZF - e), (R_LIFT - e, ZF - e), (big, ZF + big - R_LIFT), (big, ZF + 80), (0, ZF + 80)])
    slab = revolve_rw([(0, ZF - e), (R_LIFT - e, ZF - e), (big, ZF + big - R_LIFT), (big, ZF + big - R_LIFT + ARM_T), (R_LIFT, ZF + ARM_T), (0, ZF + ARM_T)])
    beam = unary_union([LineString([(0, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48), circ(ARM_HUB_R, 64)])
    m = K.prism(beam, ZF - 1.0, ZF + 40) ^ slab
    m = m + (K.prism(circ(PAD_R, 64, ARM_L, 0), ZF - 1.0, PAD_TOP) ^ above)
    m = m - K.prism(K.fit_hole(ARM_L, 0), KNOB_Z0, PAD_TOP + 1)
    if hole:
        m = m - K.prism(K.turn_hole(), ZF - 2, ZF + 80)
    return m.rotate((0.0, 0.0, ARM_DIR))


@lru_cache(None)
def gear_a_local(hole=True):
    base = affinity.rotate(plan_a(hole), phi_a(0.0), origin=(0, 0))
    return K.CM.cross_section(base).extrude(FA, n_divisions=N_DIV - 1, twist_degrees=TWIST_A)


@lru_cache(None)
def rotor_a_local():
    """뽑는 자세 = 자체 좌표(뒷면이 바닥). 꼬치 구멍은 합친 뒤 한 번에 뚫어요"""
    return (gear_a_local(False) + arm_local(False)) - K.prism(K.turn_hole(), -1.0, ZF + 80)


def knob_dir(th):
    return math.radians(ARM_DIR + th)


def knob_xy(th):
    a = knob_dir(th)
    return (PA[0] + ARM_L * math.cos(a), PA[1] + ARM_L * math.sin(a))


# ═════════════════ 기어 B + 굴대(한 몸) ═════════════════
B_HUB_R = 9.0
B_RIM = 4.5
BOSS_R, BOSS_T = 7.0, 1.0                        # B 뒷면의 얇은 돋을(받침 앞면과 닿는 곳)
GAP_FACE = 0.3                                   # 돋을 ↔ 받침 앞면
SHAFT_R = 3.0                                    # 굴대 Ø6
BORE_R = SHAFT_R + 0.2                           # 받침 구멍 Ø6.4(한쪽 0.2)
W_FACE = -FB / 2 - BOSS_T - GAP_FACE             # 받침 앞면 −6.8
PIN_WALL = 2.0
W_PIN = W_FACE - PIN_WALL - K.FIT_D / 2          # 가로 꼬치 가운데(축 방향)
R_G = 2.0                                        # 굴대 홈 바닥 반지름
B_PIN = R_G + 0.2 + K.SKEWER_D / 2               # 가로 꼬치 가운데(축에서 위로): 홈 바닥과 0.2
_HC = math.sqrt((K.SKEWER_D / 2) ** 2 - (B_PIN - SHAFT_R) ** 2)   # 굴대 겉면 높이에서 꼬치 반폭
G_HALF = _HC + 0.25                              # 홈 반폭(축 방향 틈 한쪽 0.25)
W_G_HI = W_PIN + G_HALF                          # 홈의 기어 쪽 벽
W_G_LO = B_PIN + W_PIN - K.SKEWER_D / 2 * math.sqrt(2) - 0.25 - R_G   # 홈의 끝 쪽(여기서 45° 로 넓어짐): 꼬치와 축 방향 틈 0.25
W_END = W_G_LO - (SHAFT_R - R_G) - 1.0           # 굴대 끝
W_BORE_END = W_END - 0.4                         # 받침 구멍 바닥


@lru_cache(None)
def plan_b():
    return outline_b().difference(spoke_windows(RFB, B_RIM, B_HUB_R, 45.0))


@lru_cache(None)
def rotor_b_local():
    """B 자체 좌표(a, b, w). 기어 w −5.5~5.5, 뒤로 돋을·굴대(홈)"""
    g = K.prism(plan_b(), -FB / 2, FB / 2)
    g = g + mf.Manifold.cylinder(BOSS_T + 0.01, BOSS_R, BOSS_R, 64).translate((0, 0, -FB / 2 - BOSS_T))
    prof = [(0, W_END), (SHAFT_R, W_END), (SHAFT_R, W_G_LO - (SHAFT_R - R_G)), (R_G, W_G_LO), (R_G, W_G_HI),
            (SHAFT_R, W_G_HI), (SHAFT_R, -FB / 2 - BOSS_T + 0.01), (0, -FB / 2 - BOSS_T + 0.01)]
    return g + revolve_rw(prof, 64)


def rotor_b_print():
    """뽑는 자세: B 앞면이 바닥, 굴대가 위로"""
    return tf(rotor_b_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, FB / 2]])


# ═════════════════ 받침(뒤판에 K3·M3 꼬치로 고정) ═════════════════
HF1, HF2 = "K3", "M3"
PF1, PF2 = K.hole(HF1), K.hole(HF2)              # (0, 40), (20, 40)
BR_A0, BR_A1 = -8.0, 11.0                        # 기운 덩어리의 가로 범위(B 자체 a)
BR_B0, BR_B1 = -30.0, B_PIN + K.FIT_D / 2 + 2.5  # 세로 범위(B 자체 b)
FOOT_Y1 = CB[1] - RAB - 2.2                      # 발 윗면(B 맨 아래 이보다 2.2 아래)
FOOT_Y0 = PF1[1] - K.FIT_D / 2 - 4.0
FOOT_X0, FOOT_X1 = PF1[0] - K.FIT_D / 2 - 3.0, PF2[0] + K.FIT_D / 2 + 3.0
LEG_A0, LEG_A1, LEG_B1 = -4.0, 7.0, -9.0         # 아래로 내려가 발에 붙는 다리(B 자체 a, b)
FIX_TOP = 14.5                                   # 고정 꼬치 구멍 끝(막힘): 꼬치 20 mm 가 뒤판 뒷면과 같게 들어가요
FOOT_Z = FIX_TOP + 2.0
PIN_A0 = -5.5                                    # 가로 꼬치 구멍 막힌 끝(B 자체 a)
PIN_LEN = 20


def teardrop_flat(cx, cy, r):
    """+y 쪽이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍(받침 없이 뽑힘)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def along_a(shape_bw, a0, a1):
    """(b, w) 평면 모양을 a 방향으로 a0~a1 밀어 올린 B 자체 좌표 입체"""
    return tf(K.prism(shape_bw, a0, a1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


@lru_cache(None)
def bracket_asm():
    """조립 자리 그대로(뒤판에 닿는 면 z 0). 뽑는 자세도 같음"""
    def lbox(a0, a1, b0, b1):
        return to_b(mf.Manifold.cube((a1 - a0, b1 - b0, W_FACE + 60)).translate((a0, b0, -60)))
    wedge = lbox(BR_A0, BR_A1, LEG_B1, BR_B1) + lbox(LEG_A0, LEG_A1, BR_B0, LEG_B1 + 0.01)
    wedge = wedge ^ bx(-200, 200, 0, 200, 0.0, 100)
    foot = bx(FOOT_X0, FOOT_X1, FOOT_Y0, FOOT_Y1, 0.0, FOOT_Z)
    m = wedge + foot
    bore = mf.Manifold.cylinder(W_FACE + 1 - W_BORE_END, BORE_R, BORE_R, 64).translate((0, 0, W_BORE_END))
    m = m - to_b(bore)
    m = m - to_b(along_a(teardrop_flat(B_PIN, W_PIN, K.FIT_D / 2), PIN_A0, BR_A1 + 5))
    for p in (PF1, PF2):
        m = m - cyl_z(p[0], p[1], -1.0, FIX_TOP, K.FIT_D / 2)
    return m


# ═════════════════ 꼬치·고리 ═════════════════
RING_T4, RING_T2 = 4.0, 2.0
N_BACK_RING = 3                                  # A 뒤의 두꺼운 고리(z 0~12)
Z_BACK_RINGS = N_BACK_RING * RING_T4             # 12
Z_RING_F = ZA0 + HUB_TOP + 0.5                   # A 앞 얇은 고리
SK_A_LEN = 40
SK_BACK = 2.0
SK_A_Z = (-K.BOARD_T - SK_BACK, SK_A_LEN - K.BOARD_T - SK_BACK)
SK_F_LEN = 20
SK_F_Z = (-K.BOARD_T, SK_F_LEN - K.BOARD_T)


def sk_z(x, y, z0, z1):
    return cyl_z(x, y, z0, z1, K.SKEWER_D / 2, 32)


def ring_solid(x, y, z0, t):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2, 48) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2, 48)


def pin_solid():
    a1 = PIN_A0 + PIN_LEN
    return to_b(tf(mf.Manifold.cylinder(PIN_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
                   [[0, 0, 1, PIN_A0], [1, 0, 0, B_PIN], [0, 1, 0, W_PIN]]))


def knob_solid(th):
    kx, ky = knob_xy(th)
    return sk_z(kx, ky, ZA0 + KNOB_Z0, ZA0 + KNOB_Z0 + KNOB_LEN)


# ═════════════════ 조립 자세 ═════════════════
def th_b(th):
    """A 가 th(앞에서 보아 반시계) 돌 때 B 의 각(B 축 둘레, 앞에서 보아 반시계 +)"""
    return -(ZA / ZB) * th


def rotor_a(th, dz=0.0, shift=(0.0, 0.0)):
    return a_world(rotor_a_local(), th).translate((shift[0], shift[1], dz))


def rotor_b(th, dw=0.0, shift=(0.0, 0.0, 0.0)):
    m = rotor_b_local().translate((0.0, 0.0, dw))
    return b_world(m, th_b(th), shift)


def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for p in (PA, PF1, PF2):
        board = board - cyl_z(p[0], p[1], -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -48, 48), bracket=bracket_asm(),
                skA=sk_z(*PA, *SK_A_Z), skF1=sk_z(*PF1, *SK_F_Z), skF2=sk_z(*PF2, *SK_F_Z), pin=pin_solid(),
                ringsA=unary_ring_stack(), ringF=ring_solid(*PA, Z_RING_F, RING_T2))


def unary_ring_stack():
    m = None
    for i in range(N_BACK_RING):
        r = ring_solid(*PA, RING_T4 * i, RING_T4)
        m = r if m is None else m + r
    return m


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="042-gear-a.stl", label=f"위 기어(이 {ZA}개, 비스듬한 이) + 손잡이 팔(한 몸)", count=1, make=rotor_a_local,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 이는 30° 기울어 있고 팔 아랫면은 45° 로 비스듬히 깎여 있어서 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없음"),
    dict(file="042-gear-b.stl", label=f"아래 기어(이 {ZB}개, 곧은 이) + 굴대(기어 뒤에 붙은 굵은 막대, 한 몸)", count=1, make=rotor_b_print,
         pose="기어 앞면(굴대 반대쪽)을 바닥에 놓고 굴대가 위로 서게 뽑아요. 서포트 없음"),
    dict(file="042-bracket.stl", label="받침(아래 기어의 비스듬한 굴대 구멍 + 가로 꼬치 구멍)", count=1, make=bracket_asm,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요. 비스듬한 구멍은 30° 만 기울었고 가로 꼬치 구멍은 위가 좁아지는 모양이라 서포트 없음"),
]
DISP = {"board": "뒤판", "base": "바닥판", "bracket": "받침", "skA": "위 기어 꼬치", "skF1": "받침 고정 꼬치(왼쪽)", "skF2": "받침 고정 꼬치(오른쪽)",
        "pin": "가로 꼬치", "ringsA": "뒤쪽 두꺼운 고리", "ringF": "앞쪽 얇은 고리"}
SKEWERS = [
    dict(len=SK_A_LEN, count=1, use="위 기어 축 (뒤로 2 mm, 뒤에 두꺼운 고리 3개, 앞에 얇은 고리 1개)", at=[HA]),
    dict(len=SK_F_LEN, count=2, use="받침 고정 (뒤판 뒷면과 같게, 받침 속으로)", at=[HF1, HF2]),
    dict(len=PIN_LEN, count=1, use="가로 꼬치 (받침 오른쪽 옆 구멍에 꽂아 아래 기어 굴대 홈에 걸어요)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 (위 기어 팔 끝 구멍에 앞에서 꽂음)", at=[]),
]
RINGS = {2: 1, 4: N_BACK_RING}
BUY = []

GUIDE = dict(
    principle=f"두 축이 나란하지도 않고 서로 만나지도 않게 엇갈려 있을 때(엇각) 회전을 전하는 기어예요. "
              f"위 기어는 이가 축에서 {BETA:g}° 기울어진 비스듬한 이 기어(헬리컬 기어)이고, 아래 기어는 이가 축과 나란한 곧은 이 기어예요. "
              f"아래 기어의 축을 위 기어의 축에서 {SIGMA:g}° 돌려 놓으면, 두 기어가 맞닿는 곳에서 위 기어의 이가 누운 방향과 아래 기어의 이가 선 방향이 나란해져요. "
              f"그래서 두 기어의 이가 빈틈없이 맞물려요. "
              f"위 기어는 이가 {ZA}개, 아래 기어는 {ZB}개라서 위 기어가 한 바퀴 돌면 아래 기어는 0.9 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요: {SK_A_LEN} mm 1개, {SK_F_LEN} mm 3개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 면을 뒤판 앞면에 대고 아래 구멍 두 개를 {HF1}·{HF2} 에 맞춰요. {SK_F_LEN} mm 꼬치 2개를 뒤판 뒤에서 {HF1}·{HF2} 로 밀어 받침 속까지 끝까지 넣어요. 꼬치 뒤끝이 뒤판 뒷면과 같아져요.",
        f"아래 기어의 굴대(기어 뒤에 붙은 굵은 막대)를 받침의 비스듬한 구멍에 끝까지 밀어 넣어요. 그다음 {PIN_LEN} mm 꼬치를 받침 오른쪽 옆면의 구멍에 끝까지 밀어 넣어요. 꼬치가 굴대의 홈에 걸려 아래 기어가 빠지지 않아요.",
        f"{SK_A_LEN} mm 꼬치를 뒤에서 {HA} 구멍에 꽂아요(뒤끝이 뒤판 뒷면에서 2 mm 나와요). 두꺼운 고리(4 mm) {N_BACK_RING}개를 뒤판까지 밀어 넣어요.",
        f"위 기어를 팔이 앞으로 오게 {HA} 꼬치에 끼워요. 위 기어의 이가 아래 기어의 이에 닿으면 곧게 밀지 말고, 앞에서 보아 시계 반대 방향으로 위 기어를 조금씩 돌리면서 밀어요(나사를 돌려 넣듯이). "
        f"끝까지 들어가는 동안 이 한두 개 폭쯤(한 바퀴의 10분의 1쯤) 돌아가요. 걸리면 아래 기어를 손가락으로 살짝 돌려 이 사이를 맞춰요.",
        f"얇은 고리(2 mm)를 {HA} 꼬치 앞에 끼우고 기어와 0.5 mm 띄워요. {KNOB_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 바닥까지 꽂아 손잡이로 써요.",
        "손잡이를 잡고 위 기어를 돌려요. 비스듬히 놓인 아래 기어가 반대 방향으로, 조금 느리게 돌아요. 두 기어의 이 하나씩에 펜으로 점을 찍고 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[f"위 기어를 10바퀴 돌리면 아래 기어는 몇 바퀴 돌까요? 이의 수 {ZA}개와 {ZB}개로 계산해 보고, 점을 찍어 세어 맞는지 확인해요.",
         "위 기어의 이는 기울어져 있고 아래 기어의 이는 곧아요. 아래 기어의 축을 돌려 놓은 각이 위 기어의 이가 기울어진 각과 같지 않으면 어떻게 될까요? 힌트: 위에서 내려다보면서 위 기어의 이가 누운 방향과 아래 기어의 이가 선 방향이 나란한지 비교해 봐요."],
    simplify=[
        "3D 모델은 위 기어의 축이 뒤판과 나란한 가로 방향이고 아래 기어의 축이 거기서 30° 돌아가 있어요. 여기서는 위 기어를 뒤판 구멍 꼬치에 끼우려고 모델 전체를 세로축으로 돌려 위 기어의 축이 앞뒤를 향하게 했어요. "
        f"두 축 사이각 {SIGMA:g}°, 두 축 사이 거리 {C_DIST:.1f} mm, 위 기어가 위·아래 기어가 아래인 것은 모델과 같아요.",
        f"모델의 위 기어 가운데를 가장 가까운 구멍 {HA} 로 4.2 mm 올렸고, 아래 기어도 같이 올려 두 기어 사이 거리를 지켰어요. "
        f"두 기어 가운데는 뒤판 앞 {ZC:g} mm 에 있어요(모델 30 mm). 꼬치가 앞으로 덜 나오게 당겼고, 비스듬한 아래 기어의 가장자리는 뒤판과 {ZC - (RAB * math.sin(SIGMA * DEG) + FB / 2 * math.cos(SIGMA * DEG)):.1f} mm 떨어져요.",
        f"이의 수({ZA}개와 {ZB}개), 이 크기(이에 수직으로 잰 모듈 {MN:g} mm — 모듈은 이 하나의 크기를 나타내는 수예요), 위 기어 이의 기울기 {BETA:g}°, 이 폭({FA:g} mm, {FB:g} mm)은 모델과 같아요. "
        "위 기어의 이 옆면 기울기(압력각 = 이끼리 서로 미는 면이 기울어진 정도)는 이에 수직으로 잰 값이 아래 기어와 같은 20° 가 되게 맞췄어요(모델은 위 기어의 단면에서 20°).",
        "모델의 축 기둥·고리 대신, 위 기어는 꼬치에 두꺼운 고리 3개를 깔아 앞으로 띄우고, 아래 기어는 기어와 한 몸인 굴대(지름 6 mm)를 받침의 비스듬한 구멍(지름 6.4 mm)에 넣고 가로 꼬치로 빠지지 않게 해요.",
        "모델에는 손잡이가 없어요. 위 기어 앞에 한 몸인 손잡이 팔을 붙였어요. 비스듬한 아래 기어의 앞쪽 이가 위 기어 앞면보다 조금 앞으로 나와서, 팔 아랫면을 바깥쪽으로 45° 비스듬히 깎아 올려 아래 기어를 넘어가게 했어요.",
        "모델의 기어는 속이 꽉 찬 판이에요. 출력 재료를 줄이려고 두 기어에 바퀴살 4개와 창을 냈어요. 이 두께를 기어마다 0.25 mm 씩 깎아 이 사이에 틈을 줬어요. 모델의 회전 화살표·이름표는 만들지 않았어요.",
    ],
    note="세 부품 모두 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없이 뽑아요. 위 기어는 뒷면, 아래 기어는 앞면(굴대 반대쪽), 받침은 뒤판에 닿는 면을 바닥에 놓아요. "
         "이가 작으니 출력 프로그램(슬라이서)에서 노즐(재료가 나오는 끝, 0.4 mm), 한 층의 두께(층 높이 0.12~0.16 mm), 바깥벽 3겹 이상으로 하길 권해요. 두 기어는 같은 프린터·같은 설정으로 뽑아야 잘 맞아요. "
         "굴대가 구멍에 뻑뻑하면 굴대를 사포로 살짝 문질러요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def a_teeth(th, shift=(0.0, 0.0, 0.0)):
    return a_world(teeth_a(), th).translate(shift)


def b_teeth(be, shift=(0.0, 0.0, 0.0), dw=0.0):
    return b_world(teeth_b().translate((0.0, 0.0, dw)), be, shift)


def free_b(th, sa=(0.0, 0.0, 0.0), sb=(0.0, 0.0, 0.0), dwb=0.0, lim=4.0):
    """A 를 th 에 붙잡고 B 만 돌려 볼 때 닿기 전까지의 각 (lo, hi)(B 의 제자리 각에서 잰 도). 처음부터 겹치면 None"""
    a = a_teeth(th, sa)
    base = th_b(th)

    def ov(e):
        return vol(a ^ b_teeth(base + e, sb, dwb)) > 1e-6
    c = next((e for e in [0.0] + [k * 0.1 * s for k in range(1, 40) for s in (1, -1)] if not ov(e)), None)   # 축이 옆으로 밀리면 물리는 각도 조금 달라져요
    if c is None:
        return None
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, None
        e = 0.1
        while e <= lim:
            if ov(c + sg * e):
                hi = e
                break
            lo = e
            e += 0.1
        if hi is None:
            return None
        for _ in range(12):
            mid = (lo + hi) / 2
            if ov(c + sg * mid):
                hi = mid
            else:
                lo = mid
        out.append(c + sg * lo)
    return out[1], out[0]


def to_local(m):
    """세계 → B 자체 좌표"""
    return tf(m, [[E1[0], 0, E1[2], -(E1[0] * CB[0] + E1[2] * CB[2])], [0, 1, 0, -CB[1]], [U[0], 0, U[2], -(U[0] * CB[0] + U[2] * CB[2])]])


def _measure_bracket():
    """받침을 잘라 재어 봄: 굴대 구멍 가운데·반지름, 가로 꼬치 구멍 가운데(B 자체 좌표)"""
    loc = to_local(bracket_asm())
    sec = K.D.man_slice(loc, W_FACE - 1.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.centroid.distance(Point(0, 0)))
    c = h.centroid
    rad = math.sqrt(h.area / math.pi)
    loc2 = tf(loc, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])        # (b, w, a)
    sec2 = K.D.man_slice(loc2, PIN_A0 + 1.0)
    holes2 = [Polygon(r) for p in K.D.polys(sec2) for r in p.interiors]
    h2 = min(holes2, key=lambda g: g.centroid.distance(Point(B_PIN, W_PIN)))
    x0, y0, x1, y1 = h2.bounds
    return (c.x, c.y, rad), ((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0)


def _slide_free(make, fixed, lim=3.0):
    """make(d) 가 fixed 와 닿기 전까지 + / − 로 움직일 수 있는 거리"""
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        if vol(make(sg * lim) ^ fixed) < 1e-6:
            out.append(sg * lim)
            continue
        for _ in range(20):
            mid = (lo + hi) / 2
            if vol(make(sg * mid) ^ fixed) > 1e-6:
                hi = mid
            else:
                lo = mid
        out.append(sg * lo)
    return out[1], out[0]


def _overhang(m):
    """뽑는 자세에서 45° 보다 눕어 아래를 보는 면 넓이(모두, 그중 작은 구멍 천장 다리: 고정 꼬치 구멍 끝·가로 꼬치 구멍 평평한 윗변)"""
    tm = K.to_mesh(m)
    nz, ar, c = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center
    bad = (nz < -0.72) & (c[:, 2] > 0.05)
    d = c - np.array(CB)
    w = d[:, 0] * U[0] + d[:, 2] * U[2]
    bb = d[:, 1]
    roof = (np.abs(c[:, 2] - FIX_TOP) < 0.05) | ((np.abs(w - (W_PIN + K.FIT_D / 2)) < 0.05) & (np.abs(bb - B_PIN) < K.FIT_D / 2))
    return float(ar[bad].sum()), float(ar[bad & roof].sum())


def _rot_about(m, axis, deg, p):
    """점 p 를 지나는 축 둘레로 deg 도 돌림"""
    a = np.array(axis, float)
    a /= np.linalg.norm(a)
    t = math.radians(deg)
    c, s_ = math.cos(t), math.sin(t)
    x, y, z = a
    R = np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s_, x * z * (1 - c) + y * s_],
                  [y * x * (1 - c) + z * s_, c + y * y * (1 - c), y * z * (1 - c) - x * s_],
                  [z * x * (1 - c) - y * s_, z * y * (1 - c) + x * s_, c + z * z * (1 - c)]])
    tr = np.array(p, float) - R @ np.array(p, float)
    return tf(m, [[*R[0], tr[0]], [*R[1], tr[1]], [*R[2], tr[2]]])


def _tilted_gaps(tilt_a, tilt_b, dz_a, bw):
    """A(팔+손잡이)를 dz_a 밀고 tilt_a 기울이고, B 를 축 방향 끝까지 밀고 tilt_b 기울였을 때 가장 가까운 틈(팔·꼬치와 B, B 와 뒤판)"""
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    pa = (PA[0], PA[1], ZA0 + HUB_TOP / 2 + dz_a)
    pb = tuple(np.array(CB) + np.array(U) * W_FACE)
    e1, up = np.array(E1), np.array([0.0, 1.0, 0.0])
    axb = [math.cos(math.radians(d)) * e1 + math.sin(math.radians(d)) * up for d in (0, 90, 180, 270)]
    gk, gb = 9e9, 9e9
    for th in range(0, 360, 30):
        th = float(th)
        armk = (a_world(arm_local(), th) + knob_solid(th)).translate((0, 0, dz_a))
        bf = rotor_b(th, dw=bw[1])
        bbk = rotor_b(th, dw=bw[0])
        tb = [_rot_about(bf, ax, tilt_b, pb) for ax in axb]
        for da in range(0, 360, 45):
            am = _rot_about(armk, (math.cos(math.radians(da)), math.sin(math.radians(da)), 0.0), tilt_a, pa)
            for m in tb:
                gk = min(gk, am.min_gap(m, 5.0))
        for ax in axb:
            gb = min(gb, _rot_about(bbk, ax, tilt_b, pb).min_gap(board, 5.0))
    return gk, gb


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1 축 자리(받침을 잘라 재어 봄)
    (ba, bb, br), (pb, pw, pd) = _measure_bracket()
    holes_ok = K.name_of(*PA) == HA and K.name_of(*PF1) == HF1 and K.name_of(*PF2) == HF2
    rows.append(K.row("축 자리: 위 기어는 뒤판 구멍 꼬치, 아래 기어는 받침의 비스듬한 구멍(잘라 재어 봄)",
                      holes_ok and math.hypot(ba, bb) < 0.02 and abs(br - BORE_R) < 0.03,
                      f"위 기어 축 {HA}, 받침 고정 {HF1}·{HF2}. 받침을 아래 기어 축에 수직으로 잘라 재면 구멍 가운데가 아래 기어 가운데 선에서 {math.hypot(ba, bb):.3f} mm, "
                      f"구멍 반지름 {br:.2f} mm(굴대 반지름 {SHAFT_R:g}, 한쪽 틈 {br - SHAFT_R:.2f})"))
    # 2 두 축 사이각·거리(모델과 같음)
    za = np.array([0.0, 0.0, 1.0])
    u = np.array(U)
    ang = math.degrees(math.acos(float(za @ u)))
    n = np.cross(za, u)
    n = n / np.linalg.norm(n)
    pb_w = np.array(CB)                                    # 잰 구멍 가운데가 아래 기어 가운데 선 위(위 검사)
    dist = abs(float((pb_w - np.array([PA[0], PA[1], 0.0])) @ n))
    foot_a = PA[1] - dist
    rows.append(K.row("두 축이 엇갈림: 사이각 30°, 가장 가까운 거리 = 두 피치 반지름 합 = 모델",
                      abs(ang - MODEL_SIGMA) < 1e-6 and abs(dist - C_DIST) < 1e-6 and abs(dist - MODEL_C) < 0.01 and abs(float(n[1])) > 0.999,
                      f"사이각 {ang:.2f}°(모델 {MODEL_SIGMA:g}°), 두 축이 가장 가까운 거리 {dist:.3f} mm = {RPA:.3f} + {RPB:.3f}(모델 {MODEL_C:.2f}). "
                      f"가장 가까운 두 점을 잇는 선은 세로(모델과 같음), 그 선은 뒤판 앞 {ZC:g} mm 에서 위 기어의 이 폭 가운데를 지나요"))
    # 3 이 모양
    tip_a = K.CM.tip_thickness(ZA, MTA, alpha=ALPHA_TA, s=math.pi * MTA / 2 - BL_TA, ra=RAA)
    tip_b = K.CM.tip_thickness(ZB, MN, alpha=ALPHA_N, s=math.pi * MN / 2 - BL_N, ra=RAB)
    tip_an = tip_a * math.cos(BETA * DEG)
    rva = RPA / math.cos(BETA * DEG) ** 2                  # 위 기어를 이에 수직으로 본 같은 이 모양의 평기어 반지름
    an = ALPHA_N * DEG
    eps = (math.sqrt((rva + ADD) ** 2 - (rva * math.cos(an)) ** 2) + math.sqrt(RAB ** 2 - (RPB * math.cos(an)) ** 2)
           - (rva + RPB) * math.sin(an)) / (math.pi * MN * math.cos(an))
    ok3 = (abs(MTA * math.cos(BETA * DEG) - MN) < 1e-9 and abs(BETA + 0.0 - SIGMA) < 1e-9 and min(tip_an, tip_b) >= 0.8 and eps >= 1.2
           and abs(math.degrees(math.atan(math.tan(ALPHA_TA * DEG) * math.cos(BETA * DEG))) - ALPHA_N) < 1e-6)
    rows.append(K.row("이 모양: 이에 수직으로 잰 모듈·압력각이 같음, 이 기울기 합 = 축 사이각, 이끝 0.8 mm 이상", ok3,
                      f"모듈: 위 기어 단면 {MTA:.3f} 을 이에 수직으로 재면 {MTA * math.cos(BETA * DEG):.3f} = 아래 기어 {MN:g}. 압력각: 위 기어 단면 {ALPHA_TA:.2f}° 를 이에 수직으로 재면 {ALPHA_N:g}° = 아래 기어. "
                      f"이 기울기 위 기어 {BETA:g}° 와 아래 기어 0° 를 더하면 사이각 {SIGMA:g}°. 이끝 두께 위 기어 {tip_a:.2f}(이에 수직 {tip_an:.2f}), 아래 기어 {tip_b:.2f} mm. 물림률(한 번에 물려 있는 이 쌍의 평균 개수, 이에 수직으로 봄) {eps:.2f}"))
    # 4 한 바퀴 3D 맞물림
    worst, gmin = 0.0, 9e9
    for i in range(180):
        th = 2.0 * i + 0.3
        a, b = a_teeth(th), b_teeth(th_b(th))
        worst = max(worst, vol(a ^ b))
        gmin = min(gmin, a.min_gap(b, 3.0))
    rows.append(K.row("위 기어 한 바퀴(2° 마다 180 자세) 동안 두 기어가 입체로 겹치지 않음", worst < 1e-6 and gmin > 0.05,
                      f"겹친 부피 최대 {worst:.6f} 세제곱밀리미터, 이 사이 가장 가까운 틈 {gmin:.3f} mm"))
    # 5 늘 물림 + 속도 비
    ths = [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]
    fr = [free_b(t) for t in ths]
    ok5 = all(f is not None for f in fr)
    play = [f[1] - f[0] for f in fr] if ok5 else [0.0]
    side = [math.radians(p) * RPB / 2 for p in play]
    rows.append(K.row("늘 물려 있음: 위 기어를 잡고 아래 기어만 흔들 때 노는 각(한 이 피치 동안 10 자세), 아래 기어 피치원에서 한쪽 틈 0.2~0.3 mm",
                      ok5 and max(play) < 2.5 and min(play) > 0.5 and 0.2 <= min(side) and max(side) <= 0.3,
                      f"노는 각 {min(play):.2f}~{max(play):.2f}°, 아래 기어의 피치원(두 기어가 맞닿아 구르는 원)에서 재면 한쪽 틈 {min(side):.3f}~{max(side):.3f} mm" if ok5 else "물리지 않는 자세 있음"))
    mids = [th_b(t) + (f[0] + f[1]) / 2 for t, f in zip(ths, fr)] if ok5 else [0, 0]
    slope = (mids[-1] - mids[0]) / (ths[-1] - ths[0])
    rows.append(K.row("속도 비 = 잇수의 비(0.9 배, 반대 방향): 맞물린 채 잰 아래 기어 각을 위 기어 각으로 나눔", ok5 and abs(slope + MODEL_ZA / MODEL_ZB) < 0.005,
                      f"위 기어를 {ths[-1] - ths[0]:g}° 돌리는 동안 아래 기어가 {abs(mids[-1] - mids[0]):.2f}° 반대로 돌아, 나누면 {slope:.4f}(음수는 반대 방향), 잇수로 구한 값 {-ZA / ZB:.3f}. "
                      "앞에서 보아 위 기어가 반시계로 돌면 아래 기어는 제 축 둘레로 시계 방향(반대)"))
    # 6 축 헐거움(A 꼬치 둘레 한쪽 0.2, B 굴대 구멍 한쪽 0.2)
    pa_ = (K.TURN_D - K.SKEWER_D) / 2
    pb_ = BORE_R - SHAFT_R
    cases = {"가까워짐": ((0, -pa_, 0), (0, pb_, 0)), "멀어짐": ((0, pa_, 0), (0, -pb_, 0)),
             "옆으로": ((pa_, 0, 0), tuple(-pb_ * c for c in E1)), "옆으로 반대": ((-pa_, 0, 0), tuple(pb_ * c for c in E1))}
    res6, ok6 = [], True
    for nm, (sa, sb) in cases.items():
        fs = [free_b(t, sa, sb) for t in (0.3, 6.3, 12.3)]
        ok_ = all(f is not None for f in fs)
        pl = min(f[1] - f[0] for f in fs) if ok_ else 0.0
        sh = max(abs((f[0] + f[1]) / 2) for f in fs) if ok_ else 0.0
        ok6 &= ok_ and 0.3 < pl < 3.0
        res6.append(f"{nm} 노는 각 {pl:.2f}°(물리는 자리가 {sh:.2f}° 달라짐)" if ok_ else f"{nm} 겹침")
    rows.append(K.row(f"꼬치 둘레 헐거움(위 기어 한쪽 {pa_:.2f})과 굴대 구멍 틈(아래 기어 한쪽 {pb_:.2f})으로 축이 밀려도 겹치지 않고 물림(위 기어 3 자세)", ok6,
                      ", ".join(res6) + ". 옆으로 밀리면 아래 기어가 조금 돌아간 자리에서 물려요"))
    # 7 축 방향으로 밀린 자세(A: 뒤 고리~앞 고리, B: 가로 꼬치가 허락하는 만큼)
    dz_back = ZA0 - Z_BACK_RINGS
    dz_front = Z_RING_F - (ZA0 + HUB_TOP)
    pin = pin_solid()
    bw = _slide_free(lambda d: rotor_b(0.0, dw=d), pin)
    w7 = 0.0
    for dza in (-dz_back, dz_front):
        for dwb in bw:
            for t in (0.3, 6.3, 12.3):
                w7 = max(w7, vol(a_teeth(t, (0, 0, dza)) ^ b_teeth(th_b(t), dw=dwb)))
    rows.append(K.row("앞뒤로 밀린 자세에서도 겹치지 않음(위 기어는 두 고리 사이, 아래 기어는 가로 꼬치가 허락하는 만큼)", w7 < 1e-6 and 0.15 <= min(-bw[0], bw[1]) and max(-bw[0], bw[1]) <= 0.4,
                      f"위 기어는 뒤로 {dz_back:.1f}·앞으로 {dz_front:.1f} mm, 아래 기어는 축 방향으로 뒤로 {-bw[0]:.2f} mm, 앞으로 {bw[1]:.2f} mm 움직일 수 있어요(가로 꼬치와 굴대 홈 사이). 그 끝 자세들에서 겹친 부피 최대 {w7:.6f} 세제곱밀리미터"))
    # 8 굴대 홈 ↔ 가로 꼬치(재어 봄)
    up = B_PIN - K.SKEWER_D / 2 - R_G
    rows.append(K.row("가로 꼬치가 굴대 홈에 걸려 아래 기어가 빠지지 않음(받침을 잘라 잰 구멍 자리)",
                      abs(pb - B_PIN) < 0.05 and abs(pw - W_PIN) < 0.05 and abs(pd - K.FIT_D) < 0.05 and abs(up - 0.2) < 1e-6 and rotor_b(0.0).min_gap(pin, 2.0) >= 0.15,
                      f"가로 꼬치 구멍 지름 {pd:.2f}, 굴대 가운데 선에서 {pb:.2f} mm 위, 받침 앞면에서 {W_FACE - pw:.2f} mm 뒤. 꼬치 아래와 홈 바닥 사이 {up:.2f} mm, "
                      f"꼬치와 굴대의 가장 가까운 틈 {rotor_b(0.0).min_gap(pin, 2.0):.2f} mm, 홈 폭 {2 * G_HALF:.2f} mm(꼬치 지름 {K.SKEWER_D:g})"))
    # 9 부품 겹침
    S = statics()
    worst, where = 0.0, ""
    for th in range(0, 360, 30):
        mv = {"위 기어": rotor_a(float(th)), "아래 기어": rotor_b(float(th)), "손잡이": knob_solid(float(th))}
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if {a, b} == {"위 기어", "손잡이"}:
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{a}와 {b}, 손잡이 {th}° 자세"
            for nm, s in S.items():
                if a == "위 기어" and nm == "skA":
                    continue
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{a}와 {DISP.get(nm, nm)}, 손잡이 {th}° 자세"
    rows.append(K.row("부품 겹침 0 (손잡이 12 자세: 두 기어·받침·꼬치 4개·고리·뒤판·바닥판)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where}".rstrip()))
    # 10 조립 경로
    fixed = {k: v for k, v in S.items() if k != "pin"}
    pw_, pwhere = 0.0, ""
    for d in (0.05, 0.5, 1.5, 3.0, 5.0, 8.0, 11.0, 14.0, 18.0, 22.0):
        mb = rotor_b(0.0, dw=d)
        for nm, s in fixed.items():
            if nm in ("skA", "ringsA", "ringF"):
                continue
            v = vol(mb ^ s)
            if v > pw_:
                pw_, pwhere = v, f"아래 기어와 {DISP.get(nm, nm)}, 제자리에서 {d:g} mm 앞"
    plays = []
    for d in (0.5, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 12.0, 15.0, 20.0):
        psi = TWIST_A * d / FA
        a = rotor_a(psi, dz=d)
        b = rotor_b(0.0)

        def ov(e):
            return vol(rotor_a(psi + e, dz=d) ^ b) > 1e-6
        lo = next((e / 10 for e in range(0, 30) if ov(e / 10)), 3.0)
        hi = next((e / 10 for e in range(0, 30) if ov(-e / 10)), 3.0)
        plays.append(lo + hi - 0.1 if not ov(0.0) else -1.0)
        del a
    rows.append(K.row("조립 순서: 아래 기어를 받침 구멍에 비스듬히 밀어 넣고, 위 기어를 꼬치에 돌려 가며 밀어 끼울 때 걸리지 않음",
                      pw_ < 1e-3 and min(plays) > 0.5,
                      f"아래 기어를 제자리 22 mm 앞에서 축을 따라 밀어 넣는 10 자리에서 가장 큰 겹침 {pw_:.4f} 세제곱밀리미터 {pwhere}. "
                      f"위 기어를 20 mm 앞에서부터 1 mm 밀 때마다 {abs(TWIST_A) / FA:.2f}° 씩 앞에서 보아 시계 반대 방향으로 돌리면(나사처럼) 14 자리 모두에서 아래 기어와 맞물린 채(또는 아직 닿지 않은 채) {min(plays):.1f}° 이상 놀아요"))
    # 11 손잡이
    gmin_k = 9e9
    for th in range(0, 360, 15):
        gmin_k = min(gmin_k, (a_world(arm_local(), float(th)) + knob_solid(float(th))).min_gap(rotor_b(float(th)), 5.0))
    tops = [S["bracket"].bounding_box()[5], rotor_b(0.0).bounding_box()[5], S["ringF"].bounding_box()[5], S["skA"].bounding_box()[5]]
    knob_tip = ZA0 + KNOB_Z0 + KNOB_LEN
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 다른 부품보다 앞, 한 바퀴 내내 아래 기어에 안 닿음, 꼬치 끝이 뒤판 앞 60 mm 안",
                      ARM_L >= 18 and ZA0 + PAD_TOP > max(tops) and gmin_k >= 0.8 and knob_tip <= 60,
                      f"손잡이 꼬치 구멍이 축에서 {ARM_L:g} mm. 팔 끝 둥근 부분의 맨 앞이 뒤판에서 {ZA0 + PAD_TOP:.1f} mm(다른 부품 맨 앞 {max(tops):.1f}). "
                      f"팔 아랫면을 축에서 {R_LIFT:g} mm 밖부터 45° 들어 올려 아래 기어와 가장 가까운 틈 {gmin_k:.2f} mm(24 자세). 손잡이 꼬치 앞끝 {knob_tip:.1f} mm"))
    # 11b 축이 헐거워 기울고 밀린 자세(손잡이 팔 ↔ B, B ↔ 뒤판)
    tilt_a = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / HUB_TOP)) + math.degrees(math.atan((K.FIT_D - K.SKEWER_D) / K.BOARD_T))
    tilt_b = math.degrees(math.atan(2 * (BORE_R - SHAFT_R) / (W_FACE - W_END)))
    gk, gbd = _tilted_gaps(tilt_a, tilt_b, -(ZA0 - Z_BACK_RINGS), bw)
    rows.append(K.row("축이 헐거워 기울고 앞뒤로 밀려도: 손잡이 팔·꼬치가 아래 기어에 안 닿고, 아래 기어가 뒤판에 안 닿음",
                      gk >= 0.3 and gbd >= 0.3,
                      f"위 기어는 꼬치 구멍 틈과 뒤판 구멍 틈만큼 {tilt_a:.1f}° 기울고 뒤 고리까지 {ZA0 - Z_BACK_RINGS:.1f} mm 밀림, "
                      f"아래 기어는 굴대 구멍 틈만큼 {tilt_b:.1f}° 기울고 축 방향으로 {bw[1]:.2f} mm 밀림(기우는 방향 32가지, 손잡이 12 자세). "
                      f"가장 가까운 틈: 손잡이 팔·꼬치와 아래 기어 {gk:.2f} mm, 아래 기어와 뒤판 {gbd:.2f} mm"))
    # 12 앞뒤 쌓기·꼬치
    a_front = SK_A_Z[1]
    rows.append(K.row("앞뒤 쌓기와 꼬치(5 mm 단위, 외팔 40 이내, 고리 앞으로 1 mm 이상)",
                      abs(Z_BACK_RINGS + 0.5 - ZA0) < 1e-9 and abs(ZA0 + FA / 2 - ZC) < 1e-9 and a_front - (Z_RING_F + RING_T2) >= 1.0 and a_front <= 40
                      and all(s["len"] % 5 == 0 for s in SKEWERS) and SK_F_Z[1] <= FIX_TOP and PIN_A0 + PIN_LEN - BR_A1 >= 2.0,
                      f"{HA}: 두꺼운 고리 0~{Z_BACK_RINGS:g}, 위 기어 {ZA0:g}~{ZA0 + FA:g}(가운데 {ZC:g} = 아래 기어 가운데 높이), 팔 가운데 ~{ZA0 + HUB_TOP:g}, 얇은 고리 {Z_RING_F:g}~{Z_RING_F + RING_T2:g}, "
                      f"꼬치 앞끝 {a_front:g} mm(뒤판 앞면에서). {HF1}·{HF2} {SK_F_LEN} mm: 받침 속 {SK_F_Z[1]:g} mm 까지(구멍 깊이 {FIX_TOP:g}). "
                      f"가로 꼬치 {PIN_LEN} mm 는 받침 옆으로 {PIN_A0 + PIN_LEN - BR_A1:.1f} mm 나와 잡고 뺄 수 있어요"))
    # 13 틈
    b_low = min(rotor_b(float(t)).bounding_box()[2] for t in (0, 45, 90))
    g_br = rotor_b(0.0).min_gap(S["bracket"], 3.0)
    g_foot = (CB[1] - RAB) - FOOT_Y1
    rows.append(K.row("움직이는 부품 둘레 틈", b_low >= 1.0 and g_br >= 0.15 and g_foot >= 2.0,
                      f"비스듬한 아래 기어의 가장 뒤쪽 이와 뒤판 {b_low:.2f} mm, 아래 기어와 받침 {g_br:.2f} mm(굴대 구멍 틈), 아래 기어 맨 아래 이와 받침 발 {g_foot:.1f} mm, 아래 기어 뒤쪽 얇은 원판과 받침 앞면 {GAP_FACE:g} mm"))
    # 14 살 두께
    walls = {}
    for z in (1.0, 5.0, 9.0):
        mw = K.min_wall(K.D.man_slice(gear_a_local(), z))
        if mw is not None:
            walls[f"위 기어(뒷면에서 {z:g})"] = mw
    mw = K.min_wall(K.D.man_slice(K.prism(plan_b(), 0, FB), 3.0))
    if mw is not None:
        walls["아래 기어"] = mw
    br_ = bracket_asm()
    for z in (2.0, 6.0, 8.0, 12.0):            # 가로 꼬치 구멍이 굴대 구멍을 가로지르는 높이(3~5)와 구멍이 빗면으로 나오는 높이는 빼요
        mw = K.min_wall(K.D.man_slice(br_, z))
        if mw is not None:
            walls[f"받침(뒤판에서 {z:g})"] = mw
    lowest_bore = CB[2] + W_BORE_END * U[2] - BORE_R * E1[2]
    lowest_pin = CB[2] + W_PIN * U[2] + PIN_A0 * E1[2] - K.FIT_D / 2 * U[2]
    walls.update({"굴대 구멍 바닥과 뒤판 쪽 면": lowest_bore, "가로 꼬치 구멍 끝과 뒤판 쪽 면": lowest_pin, "가로 꼬치 구멍과 받침 앞면": PIN_WALL,
                  "가로 꼬치 구멍과 받침 윗면": BR_B1 - B_PIN - K.FIT_D / 2, "가로 꼬치 구멍 끝과 받침 왼쪽 면": PIN_A0 - BR_A0,
                  "굴대 구멍과 받침 왼쪽 면": -BR_A0 - BORE_R, "발 꼬치 구멍과 발 윗면": FOOT_Y1 - PF1[1] - K.FIT_D / 2,
                  "발 꼬치 구멍 바닥": FOOT_Z - FIX_TOP, "손잡이 구멍 둘레(팔 끝 둥근 부분)": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR})
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6,
                      f"가장 얇은 곳 {wmin:.2f} mm({min(walls, key=walls.get)}). 굴대 홈 바닥 지름 {2 * R_G:g} mm. "
                      "받침을 가로로 자른 면은 가로 꼬치 구멍이 굴대 구멍 속으로 뚫고 들어가는 높이(뒤판에서 4~5 mm)와 굴대 구멍이 비스듬한 앞면으로 나오는 높이(10 mm 쯤)에서 "
                      "두 구멍이 만나는 모서리를 비스듬히 잘라 얇게 재져서 그 높이는 빼고, 그 둘레 살은 위 숫자로 따로 재요"))
    # 15 서포트
    rep, ok15 = [], True
    for p in PARTS:
        tot, bridge = _overhang(p["make"]())
        ok15 &= tot - bridge < 10.0 and bridge < 100.0
        rep.append(f"{p['file'][4:-4]} {tot - bridge:.0f} 제곱밀리미터" + (f"(구멍 천장 다리 {bridge:.0f} 제곱밀리미터 따로)" if bridge > 0 else ""))
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 45° 보다 눕어 아래를 보는 면이 거의 없음)", ok15,
                      "그런 면 넓이: " + ", ".join(rep) + f". 위 기어 이끝 기울기 {math.degrees(math.atan(math.tan(BETA * DEG) * RAA / RPA)):.1f}°, 팔 아랫면 45°, 막힌 구멍 천장만 다리로 건너요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - SHAFT_R - 0.2) < 1e-9,
                      f"위 기어 꼬치 구멍 지름 {K.TURN_D}, 받침·손잡이·고리 구멍 지름 {K.FIT_D}(꼬치 {K.SKEWER_D}). 굴대 지름 {2 * SHAFT_R:g}, 받침 구멍 {2 * BORE_R:g}"))
    xs = [PA[0] - ARM_L - PAD_R, PA[0] + ARM_L + PAD_R]
    rows.append(K.row("무대 안(바닥판 위, 뒤판 안)", CB[1] - RAB > K.BASE_TOP + 20 and xs[0] > K.BOARD_X[0] and PA[1] + RAA < K.BOARD_Y[1] - 5 and FOOT_Y0 > K.BASE_TOP + 10,
                      f"아래 기어 맨 아래 이 높이 {CB[1] - RAB:.1f} mm, 받침 발 아래 {FOOT_Y0:.1f} mm(바닥판 윗면 {K.BASE_TOP:g}), 위 기어 맨 위 {PA[1] + RAA:.1f} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 20.0                                       # 그림·조립 단계에서 위 기어를 돌려 둔 각(도)


def _front(m):
    """앞에서 본 모습(x, y)"""
    return K.D.man_plan(m)


def _top_t(m):
    """위에서 본 모습: 가로 = x, 세로 = 뒤판에서 앞으로(아래로 갈수록 앞)"""
    return tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


def _top(m):
    return K.D.man_plan(_top_t(m))


def a_face(th=TH0):
    """A 앞면 단면(앞에서 본 모습)"""
    return affinity.translate(affinity.rotate(plan_a(), phi_a(FA) + th, origin=(0, 0)), *PA)


def b_face(th=TH0, w=FB / 2):
    """B 의 앞면(비스듬한 면)을 앞에서 본 모습: 가로가 cos30° 로 줄어 보여요"""
    g = affinity.rotate(plan_b(), th_b(th), origin=(0, 0))
    return affinity.affine_transform(g, [E1[0], 0.0, 0.0, 1.0, CB[0] + w * U[0], CB[1]])


@lru_cache(None)
def _views():
    S = statics()
    mv = dict(gearA=a_world(gear_a_local(), TH0), arm=a_world(arm_local(), TH0), gearB=rotor_b(TH0), knob=knob_solid(TH0))
    keep = ("bracket", "pin", "ringsA", "ringF", "skA", "skF1", "skF2")
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k in keep or k in mv}
    fr["gearB"] = K.D.man_project(mv["gearB"])
    fr["faceA"] = a_face()
    fr["faceB"] = b_face()
    tp = {k: _top(v) for k, v in list(S.items()) + list(mv.items()) if k in keep or k in mv}
    return fr, tp


SK_COL = ("#d9b47a", "#6b4f2a")
RING_COL = ("#dbe3ec", "#64748b")


def _draw_front(f, fr):
    f.printed(fr["bracket"], 0.9)
    f.path(fr["pin"], *SK_COL, 0.9)
    f.path(fr["gearB"], "#fde3c8", "#c2410c", 0.8)
    f.printed(fr["faceB"], 0.95)
    f.skewer_end(PF1[0], PF1[1], HF1, dy=-9.0)
    f.skewer_end(PF2[0], PF2[1], HF2, dy=-9.0)
    f.printed(fr["faceA"], 0.95)
    f.printed(fr["arm"], 1.0, "hp2", 1.0)
    f.path(fr["ringF"], *RING_COL, 1.0)
    f.skewer_end(PA[0], PA[1], "", 0)
    f.path(fr["knob"], "#c8a165", "#6b4f2a", 1.0)


def draw_assembly():
    fr, tp = _views()
    f = K.Fig(1020, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 고리. 왼쪽은 앞에서, 오른쪽은 위에서 내려다본 모습이에요.", "s", "start", px=True)
    # ── 앞에서 ──
    sc = 3.3
    ox, oy = 215, 112 + sc * 158
    f.at(ox, oy, sc)
    f.text(f.xy(0, 0)[0], 80, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "P"), rows=(2, 14))
    _draw_front(f, fr)
    f.text(PA[0] + 6, PA[1] - 6, HA, "hn", "start")
    f.arc_arrow(PA[0], PA[1], RAA + 4.0, 60, 120)
    kx, ky = knob_xy(TH0)
    lx = 62
    f.label(kx, ky, lx, 150, "손잡이 꼬치", "start", "s")
    f.label(PA[0] + 16, PA[1] + 12, lx, 136, f"위 기어(이 {ZA}개)", "start", "s")
    f.label(PA[0] + 21, PA[1] - 6, lx, 122, "이가 30° 기울어 있어요", "start", "s")
    f.label(CB[0] + 13, CB[1] + 10, lx, 98, f"아래 기어(이 {ZB}개, 곧은 이)", "start", "s")
    f.label(CB[0] + 17, CB[1] - 4, lx, 84, "축이 30° 돌아가 비스듬히 보여요", "start", "s")
    pe = to_b_pt(PIN_A0 + PIN_LEN - 1.0, B_PIN, W_PIN)
    f.label(pe[0], pe[1], lx, 68, "가로 꼬치", "start", "s")
    f.label(22, 42, lx, 50, "받침", "start", "s")
    # ── 위에서 ──
    s2 = 4.0
    ox2, oy2 = 820, 120
    f.at(ox2, oy2, s2)
    f.text(ox2, 80, "위에서 내려다본 모습 (위쪽이 뒤판)", "t", px=True)
    f.path(box(-40, 0, 40, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(tp["bracket"], "#fde3c8", "#c2410c", 0.8, 0.8)
    f.path(tp["pin"], *SK_COL, 0.9)
    f.printed(tp["gearB"], 0.85)
    f.path(tp["skA"], *SK_COL, 0.9)
    f.path(tp["ringsA"], *RING_COL, 1.0)
    f.printed(tp["gearA"], 0.85)
    f.printed(tp["arm"], 1.0, "hp2", 1.0)
    f.path(tp["ringF"], *RING_COL, 1.0)
    f.path(tp["knob"], "#c8a165", "#6b4f2a", 1.0)
    L = 50.0
    f.line(0, 3, 0, -66, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb" stroke-width="1.6"')
    f.line(CB[0] - U[0] * 24, -(CB[2] - U[2] * 24), CB[0] + U[0] * L, -(CB[2] + U[2] * L), "dim",
           extra=' stroke-dasharray="5 3" stroke="#dc2626" stroke-width="1.6"')
    pts = [(CB[0] - 36 * math.sin(math.radians(t)), -CB[2] - 36 * math.cos(math.radians(t))) for t in np.linspace(0, SIGMA, 16)]
    f.polyline(pts, "#111827", 1.4)
    f.text(-9.5, -CB[2] - 40, f"{SIGMA:g}°", "t")
    f.label(0, -62, 12, -70, "위 기어 축(파란 점선)", "start", "s")
    f.label(CB[0] + U[0] * 46, -(CB[2] + U[2] * 46), -28, -74, "아래 기어 축(빨간 점선)", "end", "s")
    f.text(38, 1.8, "뒤판", "s", "end")
    f.text(0, -86, "위에서 보면 두 축이 30° 로 엇갈려요.", "s")
    f.text(0, -91.5, f"두 축은 높이가 {C_DIST:.1f} mm 달라 서로 만나지 않아요.", "s")
    # ── 글 ──
    y0 = oy - sc * 22 + 40
    lines = [f"꼬치: {SK_A_LEN} mm 는 {HA}(위 기어 축), {SK_F_LEN} mm 2개는 {HF1}·{HF2}(받침 고정), {SK_F_LEN} mm 하나는 받침 옆 가로 구멍, {KNOB_LEN} mm 는 손잡이.",
             f"고리: 두꺼운 것(4 mm) {N_BACK_RING}개를 {HA} 꼬치의 기어 뒤에, 얇은 것(2 mm) 1개를 기어 앞에 끼워요.",
             f"손잡이로 위 기어를 돌리면 아래 기어가 반대 방향으로 돌아요. 이가 {ZA}개와 {ZB}개라서 위 기어 한 바퀴에 아래 기어는 0.9 바퀴.",
             f"두 축은 평행하지도 만나지도 않아요(엇각). 위 기어 이의 기울기 {BETA:g}° 만큼 아래 기어의 축을 돌려 놓아서, 맞닿는 곳에서 두 기어의 이 방향이 같아요.",
             "앞에서 본 아래 기어는 앞면(진한 빗금)과, 비스듬해서 옆으로 보이는 두께(옅은 색)를 함께 그렸어요."]
    for i, ln in enumerate(lines):
        f.text(20, y0 + 22 * i, ln, "s", "start", px=True)
    f.h = y0 + 22 * len(lines) + 16
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def to_b_pt(a, b, w):
    return (CB[0] + a * E1[0] + w * U[0], CB[1] + b, CB[2] + a * E1[2] + w * U[2])


def _side_xz(m):
    """옆모습(가로 = x, 세로 = 뽑는 높이 z)"""
    return K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))


def draw_parts():
    f = K.Fig(1020, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 3개와 꼬치 자르기 표", "h", "start", px=True)
    # ① A
    s1 = 3.2
    f.at(170, 200, s1)
    f.text(170, 66, f"① 위 기어 + 손잡이 팔 1개 (이 {ZA}개)", "t", px=True)
    ra = rotor_a_local().rotate((0, 0, 90.0 - ARM_DIR))
    f.printed(K.D.man_plan(gear_a_local().rotate((0, 0, 90.0 - ARM_DIR))), 0.9)
    f.printed(K.D.man_plan(arm_local().rotate((0, 0, 90.0 - ARM_DIR))), 1.0, "hp2", 1.0)
    f.path(circ(RPA, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RAA, -RAA - 5, RAA, -RAA - 5, f"이끝 지름 {2 * RAA:.1f}", (0, 14))
    f.label(0, ARM_L, 20, ARM_L + 10, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}(축에서 {ARM_L:g})", "start", "s")
    f.label(1.5, -1.5, -RAA - 2, 8, f"꼬치 구멍 지름 {K.TURN_D:g}", "end", "s")
    f.text(170, 200 + s1 * (RAA + 5) + 34, f"앞면 모양. 이 {ZA}개가 {BETA:g}° 기울어 있어요", "s", px=True)
    # A 옆모습(팔이 오른쪽)
    f.at(470, 250, 3.2)
    f.text(470 + 3.2 * 6, 66, "위 기어 옆모습(뽑는 자세, 뒷면이 바닥)", "t", px=True)
    sa = _side_xz(rotor_a_local().rotate((0, 0, -ARM_DIR)))
    f.printed(sa, 0.9)
    f.dimension(RAA + 7, 0, RAA + 7, FA, f"기어 {FA:g}", (30, 4))
    f.dimension(-RAA - 4, 0, -RAA - 4, HUB_TOP, f"{HUB_TOP:g}", (-16, 4))
    f.dimension(ARM_L + PAD_R + 6, 0, ARM_L + PAD_R + 6, PAD_TOP, f"{PAD_TOP:.1f}", (22, 4))
    f.label(R_LIFT + 3.0, ZF + 3.0, R_LIFT - 14, PAD_TOP + 8, "팔 아랫면을 비스듬히 깎음(아래 기어를 넘어감)", "middle", "s")
    for k in range(-2, 3):           # 피치원에서 이 하나가 지나가는 선(앞쪽 반원 위)
        x0 = k * math.pi * MTA
        f.line(x0 + math.tan(BETA * DEG) * FA / 2, 0.3, x0 - math.tan(BETA * DEG) * FA / 2, FA - 0.3, "dim", extra=' stroke="#7c2d12" stroke-width="1.2"')
    f.text(0, -6, f"갈색 선 = 앞쪽 이의 줄({BETA:g}° 기울어짐)", "s")
    # ② B
    f.at(170, 520, 3.2)
    f.text(170, 390, f"② 아래 기어 + 굴대 1개 (이 {ZB}개)", "t", px=True)
    f.printed(plan_b(), 0.9)
    f.path(circ(BOSS_R, 64), "none", "#9a3412", 0.8, 1.0, dash="2 2")
    f.path(circ(RPB, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RAB, -RAB - 5, RAB, -RAB - 5, f"이끝 지름 {2 * RAB:.1f}", (0, 14))
    f.text(170, 520 + 3.2 * (RAB + 5) + 34, "앞면 모양(가운데 구멍 없음, 뒤로 굴대)", "s", px=True)
    f.at(470, 600, 4.0)
    f.text(470 + 4.0 * 4, 390, "아래 기어 옆모습(뽑는 자세, 앞면이 바닥)", "t", px=True)
    sb = _side_xz(rotor_b_print())
    f.printed(sb, 0.9)
    hb = rotor_b_print().bounding_box()[5]
    f.dimension(RAB + 4, 0, RAB + 4, FB, f"기어 {FB:g}", (28, 4))
    f.dimension(RAB + 4, FB, RAB + 4, hb, f"{hb - FB:.1f}", (18, 4))
    zg = FB / 2 - W_PIN
    f.label(SHAFT_R, FB / 2 - (W_G_HI + W_G_LO) / 2, 14, zg + 8, f"홈(가로 꼬치가 걸림, 바닥 지름 {2 * R_G:g})", "start", "s")
    f.label(-SHAFT_R, hb - 1.5, -12, hb + 4, f"굴대 지름 {2 * SHAFT_R:g}", "end", "s")
    # ③ 받침
    s3 = 3.2
    f.at(830, 250, s3)
    f.text(830, 66, "③ 받침 1개 (앞에서 본 모습)", "t", px=True)
    fb = _front(bracket_asm())
    f.printed(affinity.translate(fb, -10.0, -60.0), 0.9)
    for p_ in (PF1, PF2):
        f.path(K.fit_hole(p_[0] - 10.0, p_[1] - 60.0), "#ffffff", "#9a3412", 1.0, dash="2 2")
    tx = -22.0
    f.label(PF1[0] - 10.0, PF1[1] - 60.0, tx, -22.0, f"{HF1}·{HF2} 꼬치 구멍(뒤에서, 막힘, 깊이 {FIX_TOP:g})", "end", "s")
    bc = to_b_pt(0, 0, W_FACE)
    f.label(bc[0] - 10.0, bc[1] - 60.0, tx, 0.0, f"굴대 구멍 지름 {2 * BORE_R:g}({SIGMA:g}° 기울어짐)", "end", "s")
    pe = to_b_pt(BR_A1, B_PIN, W_PIN)
    f.label(pe[0] - 10.0, pe[1] - 60.0, tx, 22.0, f"가로 꼬치 구멍 {K.FIT_D:g}(오른쪽 옆면)", "end", "s")
    # 받침을 굴대 높이에서 자른 모습(위에서)
    s4 = 5.0
    f.at(840, 492, s4)
    f.text(830, 446, "받침을 굴대 높이에서 자른 모습 (위에서, 위쪽이 뒤판)", "t", px=True)
    sec = K.D.man_slice(_top_t(bracket_asm()), CB[1])
    f.path(box(-17, 0, 17, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.0)
    f.printed(affinity.translate(sec, -10.0, 0.0), 0.9)
    shaft = rotor_b_local() ^ mf.Manifold.cube((20, 20, 20)).translate((-10, -10, -FB / 2 - 20))
    sb_ = K.D.man_slice(_top_t(b_world(shaft, 0.0)), CB[1])
    f.path(affinity.translate(sb_, -10.0, 0.0), "#e2e8f0", "#475569", 0.9)
    f.path(affinity.translate(_top(pin_solid()), -10.0, 0.0), "none", "#6b4f2a", 1.0, 1.0, dash="2 2")
    f.text(16, 1.8, "뒤판", "s", "end")
    q = to_b_pt(0, 0, W_END + 3)
    f.label(q[0] - 10.0, -q[2], -19.0, -21.6, "회색 = 아래 기어의 굴대", "end", "s")
    q = to_b_pt(BR_A1 + 2, B_PIN, W_PIN)
    f.label(q[0] - 10.0, -q[2], 8.0, -21.6, "갈색 점선 = 가로 꼬치", "start", "s")
    f.text(830, 640, "가로 꼬치가 굴대 위의 홈에 걸려 아래 기어가 빠지지 않아요.", "s", px=True)
    # 표
    x0, y0 = 40, 780
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 26 + 34 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  꽂는 구멍 {', '.join(sk['at'])}" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 16, sk["use"], "s", "start", px=True)
    xr = 560
    f.text(xr, y0, "고리(공용)", "h", "start", px=True)
    f.text(xr, y0 + 26, f"두꺼운 것(4 mm) {RINGS[4]}개: {HA} 꼬치, 위 기어 뒤", "t", "start", px=True)
    f.text(xr, y0 + 50, f"얇은 것(2 mm) {RINGS[2]}개: {HA} 꼬치, 위 기어 앞", "t", "start", px=True)
    f.text(xr, y0 + 80, "더 살 것: 없음(고무줄·끈 안 써요).", "s", "start", px=True)
    f.text(xr, y0 + 100, "세 부품 모두 서포트 없이 뽑아요.", "s", "start", px=True)
    f.h = y0 + 26 + 34 * len(SKEWERS) + 10
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr, _ = _views()
    base = box(-60, 5.5, 70, K.BASE_TOP)
    br, pn, gb, ga, arm, kn, rf_ = fr["bracket"], fr["pin"], unary_union([fr["gearB"], fr["faceB"]]), fr["faceA"], fr["arm"], fr["knob"], fr["ringF"]
    rb = circ(K.RING_OD / 2 - 0.2, 48, *PA)
    steps = [
        dict(cap=f"받침을 {HF1}·{HF2} 에 대고 {SK_F_LEN} mm 꼬치 2개를 뒤에서 받침 속까지 끝까지 밀어 넣어요.",
             new=[br], old=[base], sk=[HF1, HF2],
             stack=[("뒤판", K.BOARD_T, "board"), (f"받침 속 {SK_F_Z[1]:g}", SK_F_Z[1], "new")], stack_title=f"{HF1} 꼬치 옆모습({SK_F_LEN} mm)"),
        dict(cap="아래 기어의 굴대를 받침의 비스듬한 구멍에 앞 왼쪽에서 끝까지 밀어 넣어요.",
             new=[gb], old=[base, br], sk_old=[HF1, HF2]),
        dict(cap=f"{PIN_LEN} mm 꼬치를 받침 오른쪽 옆 구멍에 끝까지 밀어 넣어 굴대 홈에 걸어요.",
             new=[pn], old=[base, br, gb], sk_old=[HF1, HF2]),
        dict(cap=f"{HA} 에 {SK_A_LEN} mm 꼬치를 뒤에서 꽂고 두꺼운 고리 {N_BACK_RING}개를 뒤판까지 밀어요.",
             new=[rb], old=[base, br, gb, pn], sk=[HA], sk_old=[HF1, HF2],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리 4 mm 3개", Z_BACK_RINGS, "ring"), (f"앞으로 {SK_A_Z[1] - Z_BACK_RINGS:g}", SK_A_Z[1] - Z_BACK_RINGS, "gap")],
             stack_title=f"{HA} 꼬치 옆모습({SK_A_LEN} mm)"),
        dict(cap="위 기어를 팔이 앞으로 오게 끼워요. 시계 반대 방향으로 조금씩 돌리며 밀면 아래 기어와 맞물려요.",
             new=[ga, arm], old=[base, br, gb, pn], sk_old=[HA, HF1, HF2],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리", Z_BACK_RINGS, "ring"), ("", 0.5, "gap"), (f"위 기어 {FA:g}", FA, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")],
             stack_title=f"{HA} 꼬치 옆모습"),
        dict(cap=f"얇은 고리를 앞에 끼우고 {KNOB_LEN} mm 꼬치를 팔 끝 구멍에 꽂아 손잡이로 써요.",
             new=[rf_, kn.buffer(0.4)], old=[base, br, gb, pn, ga, arm], sk_old=[HA, HF1, HF2]),
        dict(cap="손잡이로 위 기어를 돌려요. 비스듬한 아래 기어가 반대로, 0.9 배 빠르기로 돌아요.",
             old=[base, br, gb, pn, ga, arm, rf_, kn], sk_old=[HA, HF1, HF2],
             spin=[(PA[0], PA[1], RAA + 4.0, 60, 120)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("G", "O"), rows=(2, 14), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = TH0
    rings = [dict(kind="ring", t=4, solid=ring_solid(*PA, RING_T4 * i, RING_T4)) for i in range(N_BACK_RING)]
    return dict(
        turn=0,
        view=dict(az=38, el=22, zoom=2.2),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 표대로 잘라요: {SK_A_LEN} mm 1개, {SK_F_LEN} mm 3개, {KNOB_LEN} mm 1개. 이번에는 축이 서로 엇갈린 두 기어를 맞물려요.", add=[]),
            dict(text=f"받침의 넓은 면을 뒤판 앞면에 대고 아래 구멍 두 개를 {HF1}·{HF2} 에 맞춰요. {SK_F_LEN} mm 꼬치 2개를 뒤판 뒤에서 {HF1}·{HF2} 로 밀어 받침 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="042-bracket.stl", solid=bracket_asm()),
                      dict(kind="skewer", len=SK_F_LEN, at=HF1, solid=sk_z(*PF1, *SK_F_Z)),
                      dict(kind="skewer", len=SK_F_LEN, at=HF2, solid=sk_z(*PF2, *SK_F_Z))]),
            dict(text="아래 기어의 굴대를 받침의 비스듬한 구멍에 앞 왼쪽에서 끝까지 밀어 넣어요. 아래 기어는 축이 30° 돌아가 있어서 비스듬히 서요.",
                 add=[dict(kind="print", file="042-gear-b.stl", solid=rotor_b(th))]),
            dict(text=f"{PIN_LEN} mm 꼬치를 받침 오른쪽 옆면의 구멍에 끝까지 밀어 넣어요. 꼬치가 굴대의 홈에 걸려 아래 기어가 빠지지 않아요. 꼬치 끝이 조금 나와 있어 다시 뺄 수 있어요.",
                 add=[dict(kind="skewer", len=PIN_LEN, solid=pin_solid())]),
            dict(text=f"{SK_A_LEN} mm 꼬치를 뒤에서 {HA} 구멍에 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 나와요. 두꺼운 고리(4 mm) {N_BACK_RING}개를 꼬치에 끼워 뒤판까지 밀어요.",
                 add=[dict(kind="skewer", len=SK_A_LEN, at=HA, solid=sk_z(*PA, *SK_A_Z))] + rings),
            dict(text=f"위 기어를 팔이 앞으로 오게 {HA} 꼬치에 끼워요. 이가 비스듬해서 곧게 밀면 아래 기어에 걸려요. 앞에서 보아 시계 반대 방향으로 조금씩 돌리면서 밀면(나사를 돌려 넣듯이) 아래 기어와 맞물리며 들어가요.",
                 add=[dict(kind="print", file="042-gear-a.stl", solid=rotor_a(th))]),
            dict(text=f"얇은 고리(2 mm)를 {HA} 꼬치 앞에 끼워 기어와 0.5 mm 띄워요. {KNOB_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*PA, Z_RING_F, RING_T2)),
                      dict(kind="skewer", len=KNOB_LEN, at="손잡이", solid=knob_solid(th))]),
            dict(text="손잡이를 잡고 위 기어를 돌려요. 비스듬히 놓인 아래 기어가 반대 방향으로 조금 느리게 돌아요. 위 기어를 10바퀴 돌리면 아래 기어는 9바퀴 돌아요.", add=[]),
        ])
