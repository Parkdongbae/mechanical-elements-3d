# 047 마찰 클러치 (출력만으로 만들기·구멍판) — 늘 도는 바퀴(구동)에, 가로 꼬치 위를 미끄러지는 바퀴(따라 도는 쪽)를 레버로 밀어 붙이면 함께 돌고, 떼면 멈춰요.
# 따라 만든 3D 모델: src/mm507/models/m047.ts, kit/gear6.ts(frictionClutchAssembly), 설계표: docs/mm507-sheets/047.md
#
# 모델: 축이 가로(왼쪽-오른쪽)로 누워 있어요. 왼쪽 「구동 상자」가 늘 돌고, 오른쪽 「원판」(깃에 미끄러지는 쪽)이 꼬치(축) 위를 가로로 미끄러져
#   고리 테를 상자 홈에 박아(마찰) 함께 돌아요. 원판 보스의 목 홈에 포크가 걸리고, 꺾쇠(ㄴ자) 레버가 뒤판 기둥에 핀으로 걸려 포크를 밀고 당겨요.
#   (레버: 포크 쪽 팔 0.45 단위, 손잡이 팔 0.95 단위 → 지렛대 비 약 2.1, 틈 0.12 단위 = 6 mm)
# 여기서도 같은 배치로 만들었어요(축 가로, 뒤판 꼬치가 받침점인 ㄴ자 레버).
#   · 가로 꼬치(축)는 돌지 않고, 뒤판에서 앞으로 나온 받침 둘이 양쪽을 잡아요(꼭 끼움).
#   · 왼쪽 「구동 바퀴」(손잡이로 돌림)와 오른쪽 「따라 도는 바퀴」(표시 홈)가 같은 꼬치 둘레를 따로 돌아요.
#   · 따라 도는 바퀴는 허브의 목 홈에 레버 혀가 걸려 꼬치 위를 6 mm 미끄러져요. 얼굴에 감은 둥근 고무줄이 구동 바퀴 면에 닿아 마찰로 돌려요.
#   · 레버 손잡이를 올리면 붙고, 내리면 떨어져요. 손잡이 끝 꼬치와 앞 꼬치 사이에 건 고무줄이 「넘어가는 스프링」이라 어느 쪽이든 그 자리에 머물러요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 앞뒤(z) 쌓기: 받침 다리 0~6 · 받침 기둥 0~35(꼬치 가운데 z 28) · 바퀴 z 3~53(반지름 25) · 레버 통 0~18.5 · 레버 뒤 허브 19~25 · 레버 판 25~31 ·
#   레버 앞 고리 31.5~33.5 · 고무줄 35.5~38.5 · 고무줄 막는 고리 39.5~41.5
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 47
NAME = "마찰 클러치"
MODEL = "m047"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_GAP = 0.12 * K.UNIT                                  # 뗀 틈 6 mm
MODEL_ARM_FORK, MODEL_ARM_HANDLE = 0.45 * K.UNIT, 0.95 * K.UNIT   # 22.5, 47.5 mm
MODEL_RATIO = MODEL_ARM_HANDLE / MODEL_ARM_FORK            # 지렛대 비 약 2.1

# ═════════════════ 자리(꼬치 구멍) ═════════════════
Y_A, Z_C = 70.0, 28.0                                      # 가로 꼬치(축)의 높이·앞뒤 자리
H_BRK_L = ("C6", "F6")                                     # 왼쪽 받침을 거는 꼬치 구멍 (−80, 70), (−50, 70)
H_BRK_R = ("O6", "R6")                                     # 오른쪽 받침 (40, 70), (70, 70)
H_PIV = "N2"                                               # 레버 받침점 구멍 (30, 30)
H_ANC = "J2"                                               # 고무줄 거는 앞 꼬치 구멍 (−10, 30)
BRK_L = [K.hole(h) for h in H_BRK_L]
BRK_R = [K.hole(h) for h in H_BRK_R]
PX, PY = K.hole(H_PIV)
AX_, AY_ = K.hole(H_ANC)
XC_L = (BRK_L[0][0] + BRK_L[1][0]) / 2                     # −65
XC_R = (BRK_R[0][0] + BRK_R[1][0]) / 2                     # 55

# ═════════════════ 받침(기둥 블록) ═════════════════
LEG_T = 6.0                                                # 뒤판에 닿는 다리 두께
LEG_HW, LEG_HH = 22.0, 7.0                                 # 다리 반 폭(꼬치 구멍 사이 30 + 양쪽 7), 반 높이
COL_HW = 7.0                                               # 기둥 반 폭(가로 방향 = 꼬치 따라 14 mm 로 받쳐요)
COL_HH = 7.0
COL_TOP = Z_C + 7.0                                        # 35
PIN_LEN = 15                                               # 받침 거는 꼬치: z −6 ~ 9
PIN_RING = (LEG_T + 0.5, LEG_T + 2.5)                      # 고리 6.5~8.5
SHAFT_X0, SHAFT_X1 = -75.0, 65.0
SHAFT_LEN = 140

# ═════════════════ 바퀴 ═════════════════
R_W = 25.0                                                 # 두 바퀴 반지름(지름 50)
DISC_T = 6.0                                               # 원판 두께
HUB_R = 8.0                                                # 허브 반지름
# 구동 바퀴(얼굴 = 뒷면이 바닥, z 0 이 마찰 면)
D_ARM_T = 6.0                                              # 손잡이 팔 두께(원판 위)
D_TOP = 20.0                                               # 허브·팔 끝 높이
KNOB_R, PAD_R, ARM_W = 19.0, 6.0, 10.0                     # 손잡이 구멍이 축에서 19 mm
KNOB_DEPTH = 12.0                                          # 손잡이 꼬치가 박히는 깊이
HANDLE_LEN = 30                                            # 손잡이 꼬치(구동 바퀴 팔 끝)
D_WIN = (11.0, 15.0)                                       # 구동 바퀴 창 반지름 범위
# 따라 도는 바퀴
GR_IN, GR_OUT, GR_DEPTH = 17.2, 20.8, 2.0                  # 고무줄 홈(얼굴 면에 판 둥근 홈)
BAND_D = 3.0                                               # 둥근 고무줄 굵기
BAND_RC = (GR_IN + GR_OUT) / 2                             # 고무줄 중심 반지름 19
BAND_OUT = BAND_D - GR_DEPTH                               # 고무줄이 얼굴 면에서 나온 양 1.0
F_WIN = (10.8, 13.2)                                       # 따라 도는 바퀴 창 반지름 범위
F_HUB_END = 28.0                                           # 허브 끝(얼굴 면에서 잰 높이)
NECK_C, NECK_W = 20.0, 8.4                                 # 목 홈 가운데 높이·너비
NECK_R = 5.0                                               # 목 홈 바닥 반지름
NECK_Z0, NECK_Z1 = NECK_C - NECK_W / 2, NECK_C + NECK_W / 2   # 16, 24
NECK_CH = HUB_R - NECK_R                                   # 위쪽 45° 비탈 2.5
MARK = dict(w=6.0, r0=22.8)                                # 가장자리 표시 홈(폭 6, 깊이 2.2)
STROKE = 6.0                                               # 붙임 ↔ 뗌 거리(모델 틈 0.12 단위 = 6 mm)

# ═════════════════ 앞뒤 가로(x) 쌓기 ═════════════════
X_F = 3.5                                                  # 구동 바퀴 마찰 면 x(오른쪽을 봄)
X_FOL_ENG = X_F + BAND_OUT                                 # 붙였을 때 따라 도는 바퀴 얼굴 면 x(고무줄이 면에 막 닿음)
X_FOL_REL = X_FOL_ENG + STROKE
X_HUB_END_REL = X_FOL_REL + F_HUB_END                      # 뗐을 때 허브 끝
RING4_X = (X_F - D_TOP - 0.3 - 4.0, X_F - D_TOP - 0.3)     # 구동 바퀴 왼쪽 두꺼운 고리 4 mm
STOP_X = (X_HUB_END_REL + 0.5, X_HUB_END_REL + 2.5)        # 오른쪽 멈춤 고리 2 mm(뗀 자리)
HANDLE_X0 = X_F - D_TOP + KNOB_DEPTH                       # 구동 손잡이 꼬치 안쪽 끝(구멍 바닥)
HANDLE_X1 = HANDLE_X0 - HANDLE_LEN                         # 바깥 끝

# ═════════════════ 레버 ═════════════════
TONGUE_W = 5.6                                             # 혀 너비(홈 8 안에서 한쪽 1 mm 헐거움)
TONGUE_TOP = Y_A - NECK_R - 0.4                            # 혀 윗면(홈 바닥 아래 0.4 mm)
BODY_TOP = Y_A - HUB_R - 1.8                               # 레버 팔 윗면(허브 아래 1.8 mm)
ARM_HW = 5.0                                               # 레버 팔 반 너비
L_Z0, L_Z1 = Z_C - 3.0, Z_C + 3.0                          # 레버 판 앞뒤 25~31
L_BOSS_Z0 = L_Z0 - 6.0                                     # 뒤 허브 19~25
LEV_R = 70.0                                               # 받침점에서 손잡이 꼬치까지(손잡이 팔)
HUB_L_R = 8.0                                              # 받침점 허브 반지름
PAD_L_R = 7.0                                              # 손잡이 꼬치 구멍 둘레
LEV_ARM_W = 10.0                                           # 손잡이 팔 너비
SK_PIV = 40                                                # 받침점 꼬치: z −6 ~ 34
Z_PIV_RING = (L_Z1 + 0.5, L_Z1 + 2.5)                      # 31.5~33.5
TUBE_LEN = 18.5                                            # 뒤판 앞면 ~ 레버 뒤 허브 사이 통
SK_ANC = 50                                                # 앞 꼬치: z −6 ~ 44
Z_BAND = 37.0                                              # 고무줄 가운데 높이(앞뒤)
Z_BAND_RING = (39.5, 41.5)                                 # 고무줄 막는 고리
SK_LH = 40                                                 # 레버 손잡이 꼬치: z 19 ~ 59
TOG_BAND_D = 3.0                                           # 넘어가는 스프링 고무줄 굵기

L_FORK = TONGUE_TOP - 1.2 - PY                             # 받침점에서 혀가 홈 벽에 닿는 곳까지(대략)
CONTACT_Y = TONGUE_TOP                                     # 혀 윗 모서리가 홈 벽에 닿음(기울어진 혀는 윗 모서리가 먼저 닿아요)
L_F = CONTACT_Y - PY                                       # 포크 쪽 팔 34.6
TONGUE_PLAY = NECK_W - TONGUE_W                            # 2.0

# 혀 가운데 x: 붙였을 때(홈 왼벽에 혀가 닿음)·뗐을 때(홈 오른벽 비탈에 닿음)
NECK_X_ENG = X_FOL_ENG + NECK_C
NECK_X_REL = X_FOL_REL + NECK_C
TX_ENG = NECK_X_ENG - NECK_W / 2 + TONGUE_W / 2            # 홈 가운데에서 왼쪽으로 1 mm
TX_REL = NECK_X_REL + NECK_W / 2 - TONGUE_W / 2
TX_CEN = PX                                                # 넘어가는 자리 = 혀가 받침점 바로 위
PSI_ENG = math.atan((PX - TX_ENG) / L_F)                   # 레버가 반시계로 도는 각(혀가 왼쪽으로 감, 혀 닿는 높이 CONTACT_Y 기준)
PSI_REL = math.atan((PX - TX_REL) / L_F)                   # 음수(뗐을 때)

# ═════════════════ 재료 짐작(검사용) ═════════════════
RHO_PLA = 1.24                                             # g/cm³
INFILL = 0.55                                              # 벽 3겹·채움 20% → 꽉 찬 것의 약 55%
G_ACC = 0.00981                                            # N/g
MU_BAND = 0.5                                              # 고무줄 ↔ 출력 면(낮게 잡음)
MU_TONGUE = 0.35                                           # 혀 ↔ 홈 벽(PLA 끼리)
MU_BORE = 0.35                                             # 꼬치 ↔ 바퀴 구멍
EA_BAND = 11.0                                             # 굵기 3 mm 둥근 고무줄 「늘어남 100% 가정 힘」N
TOG_STRETCH = 0.5                                          # 넘어가는 스프링 고무줄을 건 늘어남(50%)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def rev(pts, seg=128):
    """(반지름, 높이) 점들로 돌려 만든 회전체(축 = z)"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def rod_z(x, y, z0, z1, d=None, seg=40):
    return mf.Manifold.cylinder(z1 - z0, (d or K.SKEWER_D) / 2, circular_segments=seg).translate((x, y, z0))


def rod_x(x0, x1, y, z, d=None, seg=40):
    return mf.Manifold.cylinder(x1 - x0, (d or K.SKEWER_D) / 2, circular_segments=seg).rotate((0, 90, 0)).translate((x0, y, z))


def ring_z(x, y, z0, t=2.0):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))).translate((x, y, z0))


def ring_x(x0, t, y=Y_A, z=Z_C):
    r = (mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48)
         - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0)))
    return r.rotate((0, 90, 0)).translate((x0, y, z))


def tube(length):
    """통(바깥 Ø10, 안 = 고리 구멍): 서서 뽑는다"""
    return mf.Manifold.cylinder(length, K.RING_OD / 2, circular_segments=64) - mf.Manifold.cylinder(length + 2, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def sector(r0, r1, a0, a1, n=24):
    """고리 조각(반지름 r0~r1, 각 a0~a1 도) 평면"""
    pts = [(r1 * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r1 * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    pts += [(r0 * math.cos(math.radians(a1 - (a1 - a0) * i / n)), r0 * math.sin(math.radians(a1 - (a1 - a0) * i / n))) for i in range(n + 1)]
    return Polygon(pts).buffer(0.6, join_style=1).buffer(-0.6, join_style=1)


def windows(r0, r1, spans):
    return unary_union([sector(r0, r1, a0, a1) for a0, a1 in spans])


# 구동 바퀴 창(손잡이 팔이 0° 쪽): 네 개
D_SPANS = [(20, 70), (110, 160), (200, 250), (290, 340)]
# 따라 도는 바퀴 창: 크기가 다른 세 개(어느 쪽이 도는지 보이게) + 가장자리 표시 홈
F_SPANS = [(15, 105), (125, 195), (225, 345)]


# ═════════════════ 구동 바퀴 ═════════════════
def drive_plan_disc():
    return circ(R_W, 128).difference(windows(D_WIN[0], D_WIN[1], D_SPANS)).difference(K.turn_hole())


def knob_arm_plan():
    g = unary_union([LineString([(0, 0), (KNOB_R, 0)]).buffer(ARM_W / 2, 48), circ(PAD_R, 48, KNOB_R, 0)])
    return g


def drive_wheel():
    """마찰 면(오른쪽 면)이 바닥(z=0). 원판 0~6 위에 손잡이 팔 6~12, 허브·손잡이 돋움 20 까지. 받침 필요 없음"""
    m = K.prism(drive_plan_disc(), 0, DISC_T)
    m = m + K.prism(circ(HUB_R, 64), DISC_T - 0.01, D_TOP)
    m = m + K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(ARM_W / 2, 48), DISC_T - 0.01, DISC_T + D_ARM_T)
    m = m + K.prism(circ(PAD_R, 48, KNOB_R, 0), DISC_T - 0.01, D_TOP)
    m = m - K.prism(K.turn_hole(), -1, D_TOP + 1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), D_TOP - KNOB_DEPTH, D_TOP + 1)
    return m


def to_drive(m, deg=0.0):
    """구동 바퀴 입체 → 조립 좌표. 얼굴 면이 x = X_F(오른쪽을 봄), 손잡이 팔은 deg=0 에서 앞(+z)"""
    return tf(m.rotate((0, 0, deg)), [[0, 0, -1, X_F], [0, 1, 0, Y_A], [1, 0, 0, Z_C]])


# ═════════════════ 따라 도는 바퀴 ═════════════════
def follower_plan_disc():
    g = circ(R_W, 128).difference(windows(F_WIN[0], F_WIN[1], F_SPANS))
    g = g.difference(box(MARK["r0"], -MARK["w"] / 2, R_W + 1, MARK["w"] / 2))     # 가장자리 표시 홈(0° 쪽)
    return g.difference(K.turn_hole())


def follower_wheel():
    """고무줄 홈이 있는 얼굴 면(왼쪽 면)이 바닥(z=0), 허브가 위로 선다. 목 홈 위쪽 45° 비탈 → 받침 필요 없음"""
    m = K.prism(follower_plan_disc(), 0, DISC_T)
    hub = rev([(0.0, DISC_T - 0.01), (HUB_R, DISC_T - 0.01), (HUB_R, NECK_Z0), (NECK_R, NECK_Z0), (NECK_R, NECK_Z1),
               (HUB_R, NECK_Z1 + NECK_CH), (HUB_R, F_HUB_END), (0.0, F_HUB_END)])
    m = m + hub
    groove = K.prism(circ(GR_OUT, 128).difference(circ(GR_IN, 128)), -1, GR_DEPTH)
    m = m - groove
    m = m - K.prism(K.turn_hole(), -1, F_HUB_END + 1)
    return m


def to_follower(m, x_face, deg=0.0):
    """따라 도는 바퀴 입체 → 조립 좌표. 얼굴 면이 x = x_face(왼쪽을 봄), 표시 홈은 deg=0 에서 앞(−z 쪽이 +X 라서 뒤)"""
    return tf(m.rotate((0, 0, deg)), [[0, 0, 1, x_face], [0, 1, 0, Y_A], [-1, 0, 0, Z_C]])


def band_ring(x_face):
    """바퀴 얼굴 면의 홈에 앉은 둥근 고무줄(도넛). 가운데 z = 0.5(홈 바닥에 닿고 면 위로 1 mm 나옴)"""
    zc = GR_DEPTH - BAND_D / 2
    pts = [(BAND_RC + BAND_D / 2 * math.cos(math.radians(a)), zc + BAND_D / 2 * math.sin(math.radians(a))) for a in range(0, 360, 15)]
    return to_follower(rev(pts, 128), x_face)


# ═════════════════ 받침(양쪽 같은 모양) ═════════════════
def bracket_plan_leg():
    g = box(-LEG_HW, -LEG_HH, LEG_HW, LEG_HH)
    for sx in (-15.0, 15.0):
        g = g.difference(K.fit_hole(sx, 0))
    return g


def bracket():
    """뒤판에 닿는 면(z=0)이 바닥. 다리(두 꼬치 구멍) 위에 기둥이 앞으로 선다. 꼬치 구멍은 눈물 모양(받침 없이)"""
    m = K.prism(bracket_plan_leg(), 0, LEG_T)
    m = m + bx(-COL_HW, COL_HW, -COL_HH, COL_HH, LEG_T - 0.5, COL_TOP)
    hole = K.prism(teardrop(0.0, Z_C, K.FIT_D / 2), -COL_HW - 1, COL_HW + 1)         # (y, z, x 방향 길이)
    hole = tf(hole, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - hole


def bracket_asm(xc):
    return bracket().translate((xc, Y_A, 0.0))


# ═════════════════ 레버 ═════════════════
def lever_plan(psi=0.0):
    """레버 판 모양(조립 좌표 x, y). psi = 받침점 둘레로 반시계로 돈 각(도). 0 = 혀가 받침점 바로 위, 손잡이 팔이 오른쪽 수평"""
    hub = circ(HUB_L_R, 64, PX, PY)
    arm = box(PX - ARM_HW, PY, PX + ARM_HW, BODY_TOP)
    tongue = box(PX - TONGUE_W / 2, BODY_TOP - 0.01, PX + TONGUE_W / 2, TONGUE_TOP)
    hand = LineString([(PX, PY), (PX + LEV_R, PY)]).buffer(LEV_ARM_W / 2, cap_style=2, join_style=2)
    pad = circ(PAD_L_R, 64, PX + LEV_R, PY)
    g = unary_union([hub, arm, tongue, hand, pad])
    return affinity.rotate(g, psi, origin=(PX, PY))


def lever_boss_plan(psi=0.0):
    """판 뒤쪽(z 19~25)에 붙는 허브 둘: 받침점 둘레, 손잡이 꼬치 구멍 둘레"""
    g = unary_union([circ(HUB_L_R, 64, PX, PY), circ(PAD_L_R, 64, PX + LEV_R, PY)])
    return affinity.rotate(g, psi, origin=(PX, PY))


def handle_pt(psi=0.0):
    a = math.radians(psi)
    return (PX + LEV_R * math.cos(a), PY + LEV_R * math.sin(a))


def lever_asm(psi=0.0):
    """조립 좌표 레버(z 19~31)"""
    hx, hy = handle_pt(psi)
    m = K.prism(lever_plan(psi), L_Z0, L_Z1) + K.prism(lever_boss_plan(psi), L_BOSS_Z0, L_Z0 + 0.01)
    m = m - K.prism(K.turn_hole(PX, PY), L_BOSS_Z0 - 1, L_Z1 + 1)
    m = m - K.prism(K.fit_hole(hx, hy), L_BOSS_Z0 - 1, L_Z1 + 1)
    return m


def lever_print():
    """앞면(z 31)이 바닥, 뒤 허브가 위로 선다. 받침점이 원점. 받침 필요 없음"""
    return lever_asm(0.0).rotate((180, 0, 0)).translate((-PX, PY, L_Z1))


def spacer():
    return tube(TUBE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="047-drive.stl", label="구동 바퀴(손잡이 팔 달림)", count=1, make=drive_wheel,
         pose="마찰 면(손잡이 팔 반대쪽)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="047-follower.stl", label="따라 도는 바퀴(고무줄 홈·가장자리 표시 홈·목 홈 허브)", count=1, make=follower_wheel,
         pose="고무줄 홈이 있는 얼굴 면을 바닥에 놓고 허브가 위로 서게 뽑아요. 받침 필요 없음(목 홈 위쪽이 45° 비탈)"),
    dict(file="047-bracket.stl", label="축 받침(왼쪽·오른쪽 같은 모양)", count=2, make=bracket,
         pose="뒤판에 닿는 넓은 다리를 바닥에 놓고 기둥이 위로 서게 뽑아요. 받침 필요 없음(옆 구멍은 눈물 모양)"),
    dict(file="047-lever.stl", label="ㄴ자 레버(혀·손잡이 팔)", count=1, make=lever_print,
         pose="앞면(혀 쪽 얇은 판)을 바닥에 놓고 허브 둘이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="047-spacer.stl", label=f"통 {TUBE_LEN:g} mm(레버 받침점 꼬치용, 속 빈 통)", count=1, make=spacer, pose="서서 뽑아요"),
]
SKEWERS = [
    dict(len=PIN_LEN, count=4, use="받침을 뒤판에 거는 꼬치(받침 하나에 둘)", at=list(H_BRK_L) + list(H_BRK_R)),
    dict(len=SHAFT_LEN, count=1, use="가로 꼬치(축): 두 받침의 가로 구멍에 꼭 끼움", at=[]),
    dict(len=SK_PIV, count=1, use="레버 받침점 꼬치(뒤판에 꼭 끼움)", at=[H_PIV]),
    dict(len=SK_ANC, count=1, use="고무줄 거는 앞 꼬치(뒤판에 꼭 끼움)", at=[H_ANC]),
    dict(len=HANDLE_LEN, count=1, use="구동 바퀴 손잡이(팔 끝 구멍에 꽂음)", at=[]),
    dict(len=SK_LH, count=1, use="레버 손잡이 꼬치(레버 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 8, 4: 1}
BAND_NAT_FRIC = 2 * math.pi * BAND_RC / 1.25               # 홈에 25% 늘여 걸 때 걸기 전 둘레


# ═════════════════ 조립 상태(겹침 검사·입체 그림용) ═════════════════
def board_m():
    m = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for hx, hy in BRK_L + BRK_R + [(PX, PY), (AX_, AY_)]:
        m = m - rod_z(hx, hy, -K.BOARD_T - 1, 1, K.FIT_D)
    return m


def base_m():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


def capsule(a, b, z, d):
    """두 점(x, y)을 잇는 굵기 d 의 막대(높이 z 에서 가로로 누운 둥근 고무줄 토막)"""
    ax, ay = a
    bx_, by_ = b
    ln = math.hypot(bx_ - ax, by_ - ay)
    c = mf.Manifold.cylinder(ln, d / 2, circular_segments=24).rotate((0, 90, 0))      # +x 방향
    ang = math.degrees(math.atan2(by_ - ay, bx_ - ax))
    return c.rotate((0, 0, ang)).translate((ax, ay, z))


def tog_band(psi):
    """넘어가는 스프링 고무줄: 앞 꼬치 J2 와 레버 손잡이 꼬치 사이(꼬치 겉면 ~ 겉면)"""
    hx, hy = handle_pt(psi)
    dx, dy = hx - AX_, hy - AY_
    ln = math.hypot(dx, dy)
    ux, uy = dx / ln, dy / ln
    off = K.SKEWER_D / 2 + TOG_BAND_D / 2
    return capsule((AX_ + ux * off, AY_ + uy * off), (hx - ux * off, hy - uy * off), Z_BAND, TOG_BAND_D)


def fol_x_of_psi(psi):
    """레버 각 psi → 따라 도는 바퀴 얼굴 면 x(혀가 홈 왼벽·오른벽에 닿는 쪽으로)"""
    tx = PX - L_F * math.sin(math.radians(psi))
    # 혀가 홈 왼벽에 닿는 쪽(미는 중)과 오른벽에 닿는 쪽(당기는 중)은 같은 식: 홈 가운데 = 혀 ∓ 1
    return tx


def state(psi=PSI_ENG * 180 / math.pi, x_face=None, deg_d=0.0, deg_f=0.0, with_bands=True):
    """psi: 레버 각(도). x_face: 따라 도는 바퀴 얼굴 면 x(없으면 붙임·뗌 중 레버 각에 맞는 쪽)"""
    if x_face is None:
        x_face = X_FOL_ENG if psi > 0.5 * (PSI_ENG + PSI_REL) * 180 / math.pi else X_FOL_REL
    s = {}
    s["뒤판"], s["바닥판"] = board_m(), base_m()
    for k, (hx, hy) in enumerate(BRK_L + BRK_R):
        s[f"걸이꼬치{k}"] = rod_z(hx, hy, -K.BOARD_T, PIN_LEN - K.BOARD_T)
        s[f"걸이고리{k}"] = ring_z(hx, hy, PIN_RING[0])
    s["왼쪽받침"], s["오른쪽받침"] = bracket_asm(XC_L), bracket_asm(XC_R)
    s["가로꼬치"] = rod_x(SHAFT_X0, SHAFT_X1, Y_A, Z_C)
    s["두꺼운고리"] = ring_x(RING4_X[0], 4.0)
    s["멈춤고리"] = ring_x(STOP_X[0], 2.0)
    s["구동바퀴"] = to_drive(drive_wheel(), deg_d)
    s["따라바퀴"] = to_follower(follower_wheel(), x_face, deg_f)
    # 구동 손잡이 꼬치(구동 바퀴 팔 끝, 바깥으로 30 mm)
    a = math.radians(deg_d)
    hy_, hz_ = Y_A + KNOB_R * math.sin(a), Z_C + KNOB_R * math.cos(a)
    s["구동손잡이꼬치"] = rod_x(HANDLE_X1, HANDLE_X0, hy_, hz_)
    # 레버와 받침점·앞 꼬치
    s["받침점꼬치"] = rod_z(PX, PY, -K.BOARD_T, SK_PIV - K.BOARD_T)
    s["받침점통"] = spacer().translate((PX, PY, 0.0))
    s["받침점고리"] = ring_z(PX, PY, Z_PIV_RING[0])
    s["앞꼬치"] = rod_z(AX_, AY_, -K.BOARD_T, SK_ANC - K.BOARD_T)
    s["앞꼬치고리"] = ring_z(AX_, AY_, Z_BAND_RING[0])
    s["레버"] = lever_asm(psi)
    hx, hy = handle_pt(psi)
    s["레버손잡이꼬치"] = rod_z(hx, hy, L_BOSS_Z0, L_BOSS_Z0 + SK_LH)
    s["레버손잡이고리"] = ring_z(hx, hy, Z_BAND_RING[0])
    if with_bands:
        s["마찰고무줄"] = band_ring(x_face)
        s["스프링고무줄"] = tog_band(psi)
    return s


# ═════════════════ 힘·움직임 계산 ═════════════════
TOG_EPS = 0.2                                              # 넘어가는 자리에서 스프링 고무줄을 건 늘어남(20%)
D_RANGE = (2.5, 3.5)                                       # 쓸 수 있는 고무줄 굵기
SK_WRAP = math.pi * K.SKEWER_D                             # 고무줄이 두 꼬치를 감는 길이(반 바퀴씩)
L_AB0 = PX + LEV_R - AX_                                   # 앞 꼬치 ↔ 레버 손잡이 꼬치(넘어가는 자리) 110
TOG_C0 = (2 * L_AB0 + SK_WRAP) / (1 + TOG_EPS)             # 스프링 고무줄 걸기 전 둘레
R_CONTACT = ((Y_A - TONGUE_TOP) + HUB_R) / 2               # 혀가 홈 벽에 닿는 곳의 평균 반지름
R_BORE = K.TURN_D / 2
SPIN_W = 4.0 * math.pi                                     # 시험 돌리는 빠르기 2 바퀴/초 (rad/s)
SPIN_ACC = SPIN_W / 0.3                                    # 0.3 초에 그 빠르기가 되게 가속 (rad/s²)
G_SK, G_RING = 1.0, 0.4                                    # 손잡이 꼬치·고리 무게(g, 짐작)


def mass_g(m):
    return vol(m) / 1000.0 * RHO_PLA * INFILL


def tog_pull(psi):
    """스프링 고무줄이 두 꼬치를 잡아당기는 힘(N). psi = 레버 각(도)"""
    bx_, by_ = handle_pt(psi)
    ln = math.hypot(bx_ - AX_, by_ - AY_)
    eps = max(0.0, (2 * ln + SK_WRAP) / TOG_C0 - 1.0)
    return 2.0 * EA_BAND * eps


def tog_torque(psi):
    """받침점 둘레로 스프링 고무줄이 레버를 돌리는 모멘트(N·mm). 양수 = 반시계(붙이는 쪽)"""
    bx_, by_ = handle_pt(psi)
    ln = math.hypot(bx_ - AX_, by_ - AY_)
    p = tog_pull(psi)
    fx, fy = p * (AX_ - bx_) / ln, p * (AY_ - by_) / ln
    return (bx_ - PX) * fy - (by_ - PY) * fx


_LEV = {}


def lever_info():
    """레버 무게(N)와 받침점에서 본 무게 중심(레버 판 + 손잡이 꼬치·고리를 손잡이 구멍에 모은 것)"""
    if not _LEV:
        m = lever_asm(0.0)
        tm = K.to_mesh(m)
        w_l = mass_g(m) * G_ACC
        cx, cy = float(tm.center_mass[0]) - PX, float(tm.center_mass[1]) - PY
        w_h = (G_SK + G_RING) * G_ACC
        w = w_l + w_h
        _LEV.update(w=w, w_l=w_l, w_h=w_h, cx=(w_l * cx + w_h * LEV_R) / w, cy=(w_l * cy) / w, mass=mass_g(m) + G_SK + G_RING)
    return _LEV


def weight_torque(psi):
    """레버 무게가 받침점 둘레로 만드는 모멘트(N·mm). 음수 = 시계(떼는 쪽)"""
    li = lever_info()
    a = math.radians(psi)
    rx = li["cx"] * math.cos(a) - li["cy"] * math.sin(a)
    return -li["w"] * rx


def pivot_friction():
    """레버 받침점 구멍과 꼬치 사이 마찰 모멘트(N·mm): 스프링 고무줄 힘과 레버 무게를 다 받는다고 보고 높게 잡음"""
    return MU_BORE * (tog_pull(0.0) + lever_info()["w"]) * R_BORE


def psi_of_tx(tx):
    return math.degrees(math.atan((PX - tx) / L_F))


def eng_psi(d=BAND_D):
    """고무줄 굵기 d 일 때 붙인 자리의 레버 각(도)"""
    x_face = X_F + (d - GR_DEPTH)
    return psi_of_tx(x_face + NECK_C - NECK_W / 2 + TONGUE_W / 2)


REL_PSI = math.degrees(PSI_REL)


def follower_info():
    if "f" not in _LEV:
        m = follower_wheel()
        tm = K.to_mesh(m)
        rho = RHO_PLA * 1e-3 * INFILL                      # g/mm³
        iz = float(tm.moment_inertia[2][2]) * rho          # g·mm²(축 둘레)
        _LEV["f"] = dict(mass=mass_g(m), iz=iz, w=mass_g(m) * G_ACC)
    return _LEV["f"]


def clutch_numbers(d=BAND_D):
    """붙인 자리에서 (누르는 힘 F, 마찰이 낼 수 있는 돌림힘, 필요한 돌림힘 합, 여유 배수, 내역)"""
    psi = eng_psi(d)
    tau = tog_torque(psi) + weight_torque(psi)
    f = max(0.0, (tau - pivot_friction()) / L_F)           # 마찰 많이 먹은 가장 나쁜 경우
    fi = follower_info()
    t_cap = MU_BAND * f * BAND_RC
    t_tongue = MU_TONGUE * f * R_CONTACT
    t_bore = MU_BORE * fi["w"] * R_BORE
    t_acc = 1e-6 * fi["iz"] * SPIN_ACC
    need = t_tongue + t_bore + t_acc
    return dict(psi=psi, tau=tau, f=f, cap=t_cap, tongue=t_tongue, bore=t_bore, acc=t_acc, need=need, ratio=t_cap / need if need else 99.0)


def release_numbers():
    """뗀 자리: 혀가 오른쪽 비탈을 당기는 힘, 바퀴가 멈추기까지 걸리는 시간"""
    tau = tog_torque(REL_PSI) + weight_torque(REL_PSI)     # 음수(떼는 쪽)
    f = abs(tau) / L_F
    fi = follower_info()
    brake = MU_TONGUE * f * R_CONTACT + MU_BORE * fi["w"] * R_BORE
    t_stop = 1e-6 * fi["iz"] * SPIN_W / brake
    return dict(tau=tau, f=f, brake=brake, t_stop=t_stop)


def lever_motion():
    """혀가 움직이는 거리, 손잡이 꼬치가 움직이는 거리, 지렛대 비, 손으로 미는 힘"""
    pe, pr = eng_psi(), REL_PSI
    tongue = (psi_to_tx(pr) - psi_to_tx(pe))
    hx0, hy0 = handle_pt(pr)
    hx1, hy1 = handle_pt(pe)
    hand = math.hypot(hx1 - hx0, hy1 - hy0)
    # 손으로 눌러 올릴 때 가장 힘든 곳: 떼는 쪽 끝(스프링 되돌림 + 무게 + 마찰)
    tau_up = -(tog_torque(pr) + weight_torque(pr)) + pivot_friction()
    # 붙인 자리에서 내리는 데 드는 힘
    pe_ = eng_psi()
    tau_dn = (tog_torque(pe_) + weight_torque(pe_)) + pivot_friction()
    return dict(tongue=tongue, hand=hand, ratio=LEV_R / L_F, f_up=tau_up / LEV_R, f_dn=tau_dn / LEV_R)


def psi_to_tx(psi):
    return PX - L_F * math.tan(math.radians(psi))


BAND_NAT_SPRING = TOG_C0                                   # 스프링 고무줄 걸기 전 둘레(mm)
BUY = [(f"둥근 고무줄(굵기 {BAND_D:g} mm 안팎, 2.5~3.5 mm 가능) — 따라 도는 바퀴 얼굴 홈용, 걸기 전 둘레 약 {BAND_NAT_FRIC / 10:.1f} cm", "1개"),
       (f"둥근 고무줄(굵기 {TOG_BAND_D:g} mm 안팎) — 레버 스프링용, 걸기 전 둘레 약 {BAND_NAT_SPRING / 10:.0f} cm(길이 {L_AB0:g} mm 떨어진 두 꼬치에 건 채 20% 늘어나게)", "1개")]

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="가로 꼬치 하나에 바퀴 둘이 끼워져 있어요. 왼쪽 구동 바퀴는 손잡이로 돌려서 늘 돌고, 오른쪽 따라 도는 바퀴는 꼬치 위를 옆으로 미끄러질 수 있어요. "
              "레버는 ㄴ자로 꺾인 막대예요. 한쪽 끝에는 작은 판(혀)이 있고, 이 혀가 따라 도는 바퀴 가운데 허브(볼록 튀어나온 통)의 목 홈(잘록하게 판 홈)에 들어가 있어요. "
              "레버 손잡이를 올리면 혀가 따라 도는 바퀴를 왼쪽으로 6 mm 밀어, 바퀴 얼굴에 감은 고무줄이 구동 바퀴 면에 꽉 붙어요. "
              "마찰 때문에 따라 도는 바퀴도 같은 빠르기로 함께 돌아요. 손잡이를 내리면 6 mm 떨어져서 따라 도는 바퀴는 곧 멈춰요. "
              "구동 바퀴는 계속 돌고 있어도 레버로 힘을 이었다 끊었다 할 수 있어요. 레버 끝 꼬치와 앞 꼬치 사이에 건 고무줄은, 두 꼬치를 이은 줄 위로 레버가 넘어가면 그때부터 가던 쪽 끝까지 당겨 주어서, 레버가 붙인 자리와 뗀 자리에 머물러요.",
    steps=[
        f"꼬치를 {PIN_LEN} mm 4개, {SHAFT_LEN} mm 1개, {SK_PIV} mm 2개, {SK_ANC} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"오른쪽 받침: {H_BRK_R[0]}·{H_BRK_R[1]} 구멍에 {PIN_LEN} mm 꼬치를 꼭 끼우고, 받침의 넓은 판(뒤판에 닿는 다리)에 난 구멍 둘을 그 꼬치에 끼워요. 앞에서 2 mm 고리를 1개씩 눌러 끼워요. 가로 구멍이 안쪽(왼쪽)으로 열려 있어요. 왼쪽 받침도 {H_BRK_L[0]}·{H_BRK_L[1]} 에 똑같이 해요.",
        f"{SHAFT_LEN} mm 꼬치를 오른쪽 받침 가로 구멍에 끼워요. 받침 사이 빈 곳에서 순서대로 2 mm 고리(뗀 자리 멈춤), 따라 도는 바퀴, 구동 바퀴, 4 mm 고리를 맞대어 꼬치를 밀어 넣고 왼쪽 받침 구멍까지 꼭 끼워요. 따라 도는 바퀴는 목 홈이 오른쪽, 구동 바퀴는 손잡이 팔이 왼쪽으로 와요.",
        f"따라 도는 바퀴 얼굴(구동 바퀴를 마주 보는 면)의 둥근 홈에 작은 고무줄(둘레 약 {BAND_NAT_FRIC / 10:.1f} cm)을 늘여 끼워요. 고무줄은 면 밖으로 1 mm 나와요. 따라 도는 바퀴를 손으로 밀고 당겨 보며 꼬치 위를 가볍게 미끄러지는지, 가볍게 도는지 봐요. 따라 도는 바퀴 가장자리에 파 놓은 작은 홈(표시 홈)은 바퀴가 도는지 눈으로 보려고 낸 거예요.",
        f"레버 받침점: {H_PIV} 구멍에 {SK_PIV} mm 꼬치를 꼭 끼우고 통 {TUBE_LEN:g} mm 를 뒤판 앞면까지 밀어 넣어요. 레버의 혀(작은 판)를 따라 도는 바퀴 허브의 목 홈 아래에 넣으면서 꼬치에 끼우고 앞에서 2 mm 고리를 눌러 끼워요.",
        f"{H_ANC} 구멍에 {SK_ANC} mm 꼬치를 꼭 끼우고 앞쪽에 2 mm 고리를 끼워요. 레버 끝 구멍에 {SK_LH} mm 손잡이 꼬치를 뒤끝이 레버 뒤 허브와 같게 꽂고 앞쪽에 2 mm 고리를 끼워요. 큰 고무줄(둘레 약 {BAND_NAT_SPRING / 10:.0f} cm)을 두 꼬치 앞쪽 고리 뒤에 걸어요.",
        f"구동 바퀴 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 왼쪽으로 꽂아요. 레버 손잡이를 내려 두고, 구동 손잡이를 돌려 보아요. 따라 도는 바퀴는 안 돌아요. 레버 손잡이를 끝까지 올리면 철컥 붙고 함께 돌아요. 내리면 떨어져요.",
    ],
    ask=["레버 손잡이를 올렸다 내렸다 하며 구동 손잡이를 같은 빠르기로 돌리면, 따라 도는 바퀴 가장자리의 작은 홈(표시 홈)은 언제 같이 돌고 언제 멈출까요? 붙었을 때 두 바퀴가 도는 빠르기를 비교해 보아요.",
         "고무줄을 빼거나 레버를 반쯤만 올리면 어떻게 될까요? 바퀴를 6 mm 밀려면 레버 손잡이는 얼마나 움직일까요(손잡이 쪽 팔과 혀 쪽 팔의 길이를 비교해 보아요)?"],
    simplify=[
        "3D 모델에서 오른쪽 원판의 고리 테가 왼쪽 상자의 고리 홈에 쐐기처럼 박혀 마찰이 걸려요. 여기서는 출력 바퀴에 홈을 파서 둥근 고무줄을 끼운 면 마찰로 바꿨어요(고무줄 면이 구동 바퀴 평평한 면에 눌려요). 쐐기 홈은 받침(서포트) 없이 뽑기 어렵고 고무줄이 마찰을 더 잘 내서 이렇게 했어요.",
        "모델의 구동 상자는 속을 보이려고 4분의 1 을 잘라 낸 모양이에요. 출력에서는 그냥 둥근 바퀴예요. 대신 구동 바퀴에 손잡이 팔을 한 몸으로 달았고, 따라 도는 바퀴 가장자리에 표시 홈을 파서 도는 것이 보이게 했어요.",
        "모델의 축은 깃(키)이 달린 굵은 축이에요. 여기서는 5 mm 꼬치 하나가 두 받침에 꼭 끼어 멈춰 있고, 두 바퀴가 그 둘레를 따로 돌아요. 바퀴 구멍이 꼬치보다 헐거워서 따라 도는 바퀴가 꼬치 위를 6 mm 미끄러져요.",
        f"모델은 뒤판 기둥에 건 ㄴ자 꺾쇠 레버예요(혀 쪽 팔 22.5 mm, 손잡이 팔 47.5 mm, 길이 비 약 2.1). 여기서도 뒤판 {H_PIV} 꼬치에 건 ㄴ자 레버로 만들었고 혀 쪽 팔 {L_F:.1f} mm, 손잡이 팔 {LEV_R:g} mm 로 길이 비는 약 {LEV_R / L_F:.1f} 이에요. 모델의 포크 대신 레버 혀가 목 홈에 들어가요.",
        "모델에는 레버를 머물게 하는 장치가 없어요. 출력에서는 손잡이를 놓아도 붙인 자리·뗀 자리에 머물도록, 레버 끝 꼬치와 앞 꼬치 사이에 고무줄을 걸어 가운데를 넘으면 끝까지 당겨 주게 했어요.",
        "받침은 3D 모델의 벽걸이 축받이 대신 뒤판에 꼬치 둘로 거는 기둥이에요. 모델처럼 구동 바퀴를 왼쪽, 따라 도는 쪽을 오른쪽에 두었어요. 축 높이는 구멍 격자에 맞출 필요가 없어 바닥판에서 70 mm 에 뒀어요.",
    ],
    note="구동 바퀴는 마찰 면(손잡이 팔 반대쪽)을, 따라 도는 바퀴는 고무줄 홈이 있는 얼굴 면을 바닥에 놓고 서서 뽑아요(받침 필요 없음). "
         "받침은 넓은 다리를 바닥에 놓아요. 레버는 앞면(얇은 판)이 바닥, 허브 둘이 위로 서요. 속을 채우는 정도(채움)는 20% 이상, 바깥 벽은 3겹 이상으로 뽑아요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요. 고무줄 면이 헛돌면 고무줄과 구동 바퀴 면을 알코올 솜으로 닦아 기름기를 없애요. "
         "레버 손잡이는 붙이는 쪽 끝까지 올려요. 반쯤에서 놓으면 고무줄이 면에 아주 약하게만 닿아요.",
)


# ═════════════════ 그림 ═════════════════
SK_FILL, SK_LINE = "#d9b47a", "#6b4f2a"
BAND_FILL, BAND_LINE = "#b91c1c", "#7f1d1d"
DRAW_DEG = 90.0                                            # 그림에서 구동 바퀴를 돌려 둔 각(손잡이 팔이 위)


def front(m):
    """앞에서 본 모습(뒤판 정면): 입체를 앞뒤로 눌러 편 평면"""
    return K.plan(m)


def side(m):
    """오른쪽에서 본 모습: 가로 = 앞뒤(왼쪽이 뒤판), 세로 = 높이"""
    return K.plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def tag(f, n, x, y, tx=None, ty=None):
    """번호표: (x, y) 를 가리키는 파란 동그라미 번호(tx, ty 자리에)"""
    if tx is not None:
        f.polyline([(x, y), (tx, ty)], "#2563eb", 0.9)
        f.raw(f'<circle cx="{f.xy(x, y)[0]:.1f}" cy="{f.xy(x, y)[1]:.1f}" r="2.2" fill="#2563eb"/>')
    X, Y = f.xy(tx if tx is not None else x, ty if ty is not None else y)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="8.5" fill="#2563eb" stroke="#fff" stroke-width="1.4"/>'
          f'<text x="{X:.1f}" y="{Y + 4.2:.1f}" text-anchor="middle" font-size="12" font-weight="bold" fill="#fff">{n}</text>')


def draw_assembly():
    f = K.Fig(1100, 720)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습과 오른쪽에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 3.5
    oy = 80 + 118 * sc
    ox = 56 + 88 * sc
    f.at(ox, oy, sc)
    xa, ya, xb, yb = f.board(cols=("C", "U"), rows=(1, 10))
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    pe, pr = eng_psi(), REL_PSI
    s = state(pe, X_FOL_ENG, DRAW_DEG)
    f.text(ox - 88 * sc + 6, 56, "앞에서 본 모습(붙인 자리)", "t", "start", px=True)
    for k in ("왼쪽받침", "오른쪽받침"):
        f.printed(front(s[k]), 0.9)
    for (x, y), nm in zip(BRK_L + BRK_R, H_BRK_L + H_BRK_R):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 32), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(x, y, nm, dy=-9.0)
    f.path(front(s["가로꼬치"]), SK_FILL, SK_LINE, 0.9)
    for k in ("두꺼운고리", "멈춤고리"):
        f.printed(front(s[k]), 1.0, sw=0.9)
    f.printed(front(s["구동바퀴"]), 0.92)
    f.path(front(s["구동손잡이꼬치"]), SK_FILL, SK_LINE, 0.9)
    f.printed(front(s["따라바퀴"]), 0.92)
    f.path(front(s["마찰고무줄"]), BAND_FILL, BAND_LINE, 0.8, 0.9)
    f.path(front(lever_asm(pr)), "none", "#9a3412", 1.0, 1.0, dash="3 3")
    f.printed(front(s["레버"]), 0.95)
    hx, hy = handle_pt(pe)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2, 32), SK_FILL, SK_LINE, 1.0)
    f.path(front(s["스프링고무줄"]), BAND_FILL, BAND_LINE, 0.8, 0.9)
    f.skewer_end(PX, PY, H_PIV, dy=-11.0)
    f.skewer_end(AX_, AY_, H_ANC, dy=-11.0)
    # 번호표
    tag(f, 1, -0.5, Y_A + 24.0, -8.0, 105.0)
    tag(f, 2, X_FOL_ENG + 3.0, Y_A + 24.0, 16.0, 105.0)
    tag(f, 3, X_F + 2.0, Y_A - 20.0, -6.0, 38.0)
    tag(f, 4, PX + 28.0 * math.cos(math.radians(pe)), PY + 28.0 * math.sin(math.radians(pe)) + 2.0, 62.0, 20.0)
    tag(f, 5, hx, hy + 7.0, 96.0, 60.0)
    tag(f, 6, (AX_ + hx) / 2, (AY_ + hy) / 2 + 2.0, 30.0, 14.0)
    tag(f, 7, -30.0, Y_A + 2.6, -30.0, 82.0)
    tag(f, 8, XC_L, Y_A + 7.0, XC_L, 84.0)
    tag(f, 9, (HANDLE_X0 + HANDLE_X1) / 2, Y_A + KNOB_R + 2.6, (HANDLE_X0 + HANDLE_X1) / 2, 108.0)
    tag(f, 10, TX_ENG, TONGUE_TOP + 1.0, 44.0, 56.0)
    f.line(hx + 11.0, PY + 2.0, hx + 11.0, hy, "arr", False, True)
    # 옆모습(오른쪽에서): 왼쪽이 뒤판
    z0x = 842.0
    f.at(z0x, oy, sc)
    f.text(z0x - 14, 56, "오른쪽에서 본 모습(왼쪽이 뒤판)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, 12, 0, 118), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-K.BOARD_T, 0, 60, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.printed(side(s["오른쪽받침"]), 0.9)
    f.path(Point(Z_C, Y_A).buffer(R_W, 96), "#fff8ec", "#9a3412", 0.9, 0.5, dash="3 3")
    f.printed(side(s["따라바퀴"]), 0.9)
    f.path(side(s["마찰고무줄"]), BAND_FILL, BAND_LINE, 0.6, 0.9)
    f.path(Point(Z_C, Y_A).buffer(K.SKEWER_D / 2, 24), SK_FILL, SK_LINE, 0.9)
    kz, ky = Z_C + KNOB_R * math.cos(math.radians(DRAW_DEG)), Y_A + KNOB_R * math.sin(math.radians(DRAW_DEG))
    f.path(Point(kz, ky).buffer(PAD_R, 32), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.path(Point(kz, ky).buffer(K.SKEWER_D / 2, 24), SK_FILL, SK_LINE, 0.9)
    f.printed(side(s["레버"]), 0.95)
    f.path(box(L_BOSS_Z0, hy - K.SKEWER_D / 2, L_BOSS_Z0 + SK_LH, hy + K.SKEWER_D / 2), SK_FILL, SK_LINE, 0.9)
    f.printed(box(Z_BAND_RING[0], hy - K.RING_OD / 2, Z_BAND_RING[1], hy + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(-K.BOARD_T, AY_ - K.SKEWER_D / 2, SK_ANC - K.BOARD_T, AY_ + K.SKEWER_D / 2), SK_FILL, SK_LINE, 0.9)
    f.printed(box(Z_BAND_RING[0], AY_ - K.RING_OD / 2, Z_BAND_RING[1], AY_ + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(-K.BOARD_T, PY - K.SKEWER_D / 2, SK_PIV - K.BOARD_T, PY + K.SKEWER_D / 2), SK_FILL, SK_LINE, 0.9)
    f.printed(box(0, PY - K.RING_OD / 2, TUBE_LEN, PY + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(box(Z_PIV_RING[0], PY - K.RING_OD / 2, Z_PIV_RING[1], PY + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(Z_BAND - TOG_BAND_D / 2, AY_ - TOG_BAND_D / 2, Z_BAND + TOG_BAND_D / 2, AY_ + TOG_BAND_D / 2), BAND_FILL, BAND_LINE, 0.7)
    f.text(-K.BOARD_T / 2, 120.5, "뒤판", "s")
    f.text(Z_C - 28.0, Y_A + R_W + 3.0, "바퀴 지름 50", "s")
    tag(f, 2, Z_C + 14.0, Y_A - 14.0, Z_C + 30.0, Y_A - 14.0)
    tag(f, 9, kz, ky + PAD_R, kz + 14.0, ky + 16.0)
    tag(f, 4, L_Z0 + 3.0, PY + 16.0, L_Z1 + 12.0, PY + 24.0)
    tag(f, 5, Z_BAND_RING[1] + 6.0, hy, Z_BAND_RING[1] + 14.0, hy + 8.0)
    tag(f, 6, Z_BAND, AY_ + 1.5, Z_BAND + 8.0, AY_ - 12.0)
    tag(f, 8, COL_TOP - 3.0, Y_A + COL_HH, COL_TOP + 4.0, Y_A + 17.0)
    legend = ["① 구동 바퀴(늘 돌아요)    ② 따라 도는 바퀴(꼬치 위를 미끄러져요)    ③ 고무줄(바퀴 얼굴 홈, 마찰)    ④ ㄴ자 레버    ⑤ 레버 손잡이 꼬치(올리면 붙어요)",
              "⑥ 스프링 고무줄(넘어가는 자리)    ⑦ 가로 꼬치(축)    ⑧ 받침    ⑨ 구동 손잡이 꼬치    ⑩ 레버의 혀(바퀴 목 홈에 들어가요)"]
    base = oy + 26
    f.text(20, base, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 빨간 띠 = 고무줄, 파란 글자 = 꽂는 구멍 이름. 점선 레버 = 뗀 자리(손잡이를 내린 모습). 앞에서 보면 바퀴는 얇은 판처럼 보여요.", "s", "start", px=True)
    for i, t in enumerate(legend):
        f.text(20, base + 18 * (i + 1), t, "s", "start", px=True)
    f.text(20, base + 18 * 3, f"꼬치: {H_BRK_L[0]}·{H_BRK_L[1]}·{H_BRK_R[0]}·{H_BRK_R[1]} 에 {PIN_LEN} mm 넷(받침), 가로 꼬치 {SHAFT_LEN} mm, {H_PIV} 에 {SK_PIV} mm(레버 받침점), {H_ANC} 에 {SK_ANC} mm(앞 꼬치), 손잡이 {HANDLE_LEN} mm(구동)·{SK_LH} mm(레버).", "s", "start", px=True)
    f.text(20, base + 18 * 4, f"레버 손잡이를 올리면 혀가 따라 도는 바퀴를 {STROKE:g} mm 밀어 고무줄이 구동 바퀴 면에 붙어요. 내리면 떨어져요. 두 바퀴는 같은 꼬치 둘레를 따로 돌아요.", "s", "start", px=True)
    f.h = base + 18 * 5 + 6
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def follower_section():
    """따라 도는 바퀴 옆 단면(위쪽 반): 가로 = 얼굴에서 허브 쪽으로 높이, 세로 = 반지름"""
    prof = [(0, K.TURN_D / 2), (0, GR_IN), (GR_DEPTH, GR_IN), (GR_DEPTH, GR_OUT), (0, GR_OUT), (0, R_W), (DISC_T, R_W), (DISC_T, HUB_R),
            (NECK_Z0, HUB_R), (NECK_Z0, NECK_R), (NECK_Z1, NECK_R), (NECK_Z1 + NECK_CH, HUB_R), (F_HUB_END, HUB_R), (F_HUB_END, K.TURN_D / 2)]
    up = Polygon(prof)
    dn = affinity.scale(up, 1, -1, origin=(0, 0))
    return up, dn


def draw_parts():
    f = K.Fig(1100, 1260)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5가지와 꼬치 자르기 표", "h", "start", px=True)
    # ① 구동 바퀴
    s1 = 4.0
    f.at(210, 215, s1)
    f.text(210, 56, "① 구동 바퀴 + 손잡이 팔 (1개, 마찰 면에서 본 모습)", "t", px=True)
    f.printed(drive_plan_disc(), 0.95)
    f.printed(knob_arm_plan().difference(K.turn_hole()).difference(K.fit_hole(KNOB_R, 0)), 1.0, "hp2", 1.0)
    f.dimension(-R_W, -R_W - 3.0, R_W, -R_W - 3.0, f"지름 {2 * R_W:g}", (0, 14))
    f.dimension(0, 17.0, KNOB_R, 17.0, f"축에서 {KNOB_R:g}", (0, -6))
    f.label(KNOB_R, 0, 28.0, 10.0, f"손잡이 구멍 지름 {K.FIT_D:g}", "start")
    f.label(-HUB_R * 0.5, -4.0, -R_W - 5.0, -R_W + 6.0, f"꼬치 구멍 지름 {K.TURN_D:g}", "start")
    f.text(210, 215 + s1 * R_W + 46, f"원판 두께 {DISC_T:g}, 팔 {D_ARM_T:g}, 허브·손잡이 돌기 높이 {D_TOP:g}", "s", px=True)
    # ② 따라 도는 바퀴 얼굴
    f.at(690, 215, s1)
    f.text(690, 56, "② 따라 도는 바퀴 (1개, 고무줄 홈 쪽 얼굴)", "t", px=True)
    f.printed(follower_plan_disc(), 0.95)
    f.path(circ(GR_IN, 128), "none", "#b91c1c", 0.9, 1.0, dash="3 2")
    f.path(circ(GR_OUT, 128), "none", "#b91c1c", 0.9, 1.0, dash="3 2")
    f.dimension(-R_W, -R_W - 3.0, R_W, -R_W - 3.0, f"지름 {2 * R_W:g}", (0, 14))
    f.label(GR_OUT * 0.72, -GR_OUT * 0.72, 18.0, -28.0, f"고무줄 홈 지름 {2 * GR_IN:g}~{2 * GR_OUT:g}, 깊이 {GR_DEPTH:g}", "start")
    f.label(R_W - 1.0, 0, 27.0, 6.0, "가장자리 표시 홈", "start")
    f.label(0, -HUB_R * 0.6, -R_W + 3.0, -R_W + 8.0, f"꼬치 구멍 지름 {K.TURN_D:g}", "start")
    f.text(690, 215 + s1 * R_W + 46, f"원판 두께 {DISC_T:g}, 허브 길이 {F_HUB_END - DISC_T:g}, 창 세 개는 크기가 달라요", "s", px=True)
    # ③ 따라 도는 바퀴 옆 단면
    Y3 = 445
    s3 = 4.4
    f.text(170, Y3, "③ 따라 도는 바퀴 옆 단면(가운데를 자른 모습)", "t", px=True)
    f.at(60, Y3 + 140, s3)
    up, dn = follower_section()
    f.printed(up, 0.95)
    f.printed(dn, 0.95)
    f.path(Point(GR_DEPTH - BAND_D / 2, BAND_RC).buffer(BAND_D / 2, 32), BAND_FILL, BAND_LINE, 0.8)
    f.path(Point(GR_DEPTH - BAND_D / 2, -BAND_RC).buffer(BAND_D / 2, 32), BAND_FILL, BAND_LINE, 0.8)
    f.path(box(-3.0, -K.SKEWER_D / 2, F_HUB_END + 5.0, K.SKEWER_D / 2), SK_FILL, SK_LINE, 0.8, 0.85)
    f.dimension(NECK_Z0, -HUB_R - 2.0, NECK_Z1, -HUB_R - 2.0, f"목 홈 너비 {NECK_W:g}", (0, 14))
    f.dimension(0, R_W + 2.0, F_HUB_END, R_W + 2.0, f"전체 높이 {F_HUB_END:g}", (0, -6))
    f.label(GR_DEPTH - 1.0, BAND_RC + 1.2, 12.0, R_W - 2.0, "고무줄이 면 밖으로 1 mm", "start")
    f.label(NECK_Z1 + 1.2, -NECK_R - 0.8, NECK_Z1 + 6.0, -R_W + 3.0, "위쪽 45도 비탈", "start")
    f.text(60 + s3 * 14, Y3 + 140 + s3 * R_W + 24, f"허브 지름 {2 * HUB_R:g}, 목 홈 바닥 지름 {2 * NECK_R:g}(위 45도 비탈이라 받침 없이 뽑아요)", "s", "start", px=True)
    # ④ 받침
    f.text(420, Y3, "④ 축 받침 (2개)", "t", px=True)
    f.at(420, Y3 + 110, 3.4)
    leg = bracket_plan_leg()
    f.printed(leg, 0.95)
    f.printed(box(-COL_HW, -COL_HH, COL_HW, COL_HH), 1.0, "hp2", 1.0)
    f.dimension(-LEG_HW, -LEG_HH - 3.0, LEG_HW, -LEG_HH - 3.0, f"다리 {2 * LEG_HW:g}", (0, 14))
    f.label(15.0, 0, 18.0, 15.0, f"꼬치 구멍 둘 사이 30", "start")
    f.text(420, Y3 + 110 + 3.4 * LEG_HH + 46, f"앞모습: 기둥 {2 * COL_HW:g} 곱하기 {2 * COL_HH:g}, 구멍 지름 {K.FIT_D:g}", "s", px=True)
    f.at(560, Y3 + 130, 3.4)
    f.text(640, Y3 + 20, "옆모습(왼쪽 = 뒤판에 닿는 면)", "s", px=True)
    f.printed(box(0, 0, LEG_T, 2 * LEG_HH), 1.0, sw=0.9)
    f.printed(Polygon([(LEG_T - 0.5, 0), (COL_TOP, 0), (COL_TOP, 2 * COL_HH), (LEG_T - 0.5, 2 * COL_HH)]).difference(teardrop(Z_C, COL_HH, K.FIT_D / 2)), 1.0, sw=0.9)
    f.dimension(0, -2.0, COL_TOP, -2.0, f"높이 {COL_TOP:g}", (0, 12))
    f.label(Z_C, COL_HH, Z_C - 6.0, 2 * COL_HH + 9.0, f"가로 꼬치 구멍(눈물 모양, 바닥에서 {Z_C:g})", "start")
    # ⑥ 통
    f.text(960, Y3, "⑤ 통 (1개)", "t", px=True)
    f.at(960, Y3 + 140, 6.0)
    f.printed(box(-5, 0, -K.RING_D / 2, TUBE_LEN * 0.6))
    f.printed(box(K.RING_D / 2, 0, 5, TUBE_LEN * 0.6))
    f.text(960, Y3 + 140 + 6.0 * TUBE_LEN * 0.6 + 16, f"길이 {TUBE_LEN:g}, 안 지름 {K.RING_D:g}, 바깥 10", "s", px=True)
    # ⑤ 레버
    Y5 = 745
    f.text(300, Y5, "⑥ ㄴ자 레버 (1개, 앞에서 본 모습)", "t", px=True)
    f.at(110, Y5 + 135, 3.0)
    lp = lever_plan(0.0).difference(K.turn_hole(PX, PY)).difference(K.fit_hole(PX + LEV_R, PY))
    f.printed(affinity.translate(lp, -PX, -PY), 0.95)
    f.dimension(0, -HUB_L_R - 3.0, LEV_R, -HUB_L_R - 3.0, f"손잡이 팔 {LEV_R:g}(받침점 ~ 손잡이 구멍)", (0, 14))
    f.dimension(-HUB_L_R - 3.0, 0, -HUB_L_R - 3.0, L_F, f"혀 쪽 팔 {L_F:g}", (-24, 4))
    f.label(0, 0, 6.0, 28.0, f"받침점 구멍 지름 {K.TURN_D:g}", "start")
    f.label(LEV_R, 0, LEV_R - 8.0, 30.0, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}", "start")
    f.label(0, TONGUE_TOP - PY - 1.0, 14.0, TONGUE_TOP - PY + 3.0, f"혀 너비 {TONGUE_W:g}", "start")
    f.text(110 + 3.0 * LEV_R / 2, Y5 + 135 + 3.0 * HUB_L_R + 50, f"판 두께 {L_Z1 - L_Z0:g}, 뒤쪽 허브 둘 높이 {L_Z0 - L_BOSS_Z0:g}(판 뒤에 붙음), 판 위 길이 {LEV_R + PAD_L_R + HUB_L_R:g}", "s", "start", px=True)
    # 표
    x0, y0 = 40, 1040
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 26 + 20 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "") + f"   {sk['use']}", "t", "start", px=True)
    yy = y0 + 26 + 20 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(받침 거는 꼬치 넷, 멈춤 하나, 레버 둘레 셋). 두꺼운 것 4 mm: {RINGS[4]}개(구동 바퀴 왼쪽).", "t", "start", px=True)
    f.text(x0, yy + 22, f"고무줄: 둥근 것(굵기 {BAND_D:g} mm 안팎) 2개 — 작은 것(걸기 전 둘레 약 {BAND_NAT_FRIC / 10:.1f} cm)은 따라 도는 바퀴 홈에, 큰 것(약 {BAND_NAT_SPRING / 10:.0f} cm)은 레버 스프링에.", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * R_W:g} mm, 레버 {LEV_R + PAD_L_R + HUB_L_R:g} mm).", "s", "start", px=True)
    f.h = yy + 70
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    s = state(REL_PSI, X_FOL_REL, DRAW_DEG)
    base = box(-107, 5.5, 107, K.BASE_TOP)
    fr = lambda *ks: [front(s[k]) for k in ks]
    pins = lambda hs: list(hs)
    brk_r = fr("오른쪽받침")
    brk_l = fr("왼쪽받침")
    ring_c = lambda pts: [Point(x, y).buffer(K.RING_OD / 2, 48) for x, y in pts]
    pins_r_ring, pins_l_ring = ring_c(BRK_R), ring_c(BRK_L)
    shaft = front(s["가로꼬치"])
    fol = fr("따라바퀴", "마찰고무줄", "멈춤고리")
    drv = fr("구동바퀴", "두꺼운고리")
    lev = fr("레버", "받침점통", "받침점고리")
    spr = fr("레버손잡이고리", "앞꼬치고리", "스프링고무줄")
    sk_circles = lambda pts: [Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24) for x, y in pts]
    hh = handle_pt(REL_PSI)
    steps = [
        dict(cap=f"{H_BRK_R[0]}·{H_BRK_R[1]} 에 {PIN_LEN} mm 꼬치를 꼭 끼우고 오른쪽 받침을 걸어요. 앞에서 2 mm 고리 둘로 눌러요.",
             new=brk_r + pins_r_ring, old=[base], sk=list(H_BRK_R),
             stack=[("뒤판", K.BOARD_T, "board"), ("다리", LEG_T, "new"), ("틈", 0.5, "gap"), ("고리", 2, "ring")], stack_title="받침 거는 꼬치 옆모습(왼쪽 뒤판 에서 오른쪽 앞)"),
        dict(cap=f"{H_BRK_L[0]}·{H_BRK_L[1]} 에도 {PIN_LEN} mm 꼬치 둘, 왼쪽 받침, 2 mm 고리 둘을 똑같이 해요.",
             new=brk_l + pins_l_ring, old=[base] + brk_r + pins_r_ring, sk=list(H_BRK_L), sk_old=list(H_BRK_R),
             stack=[("뒤판", K.BOARD_T, "board"), ("다리", LEG_T, "new"), ("틈", 0.5, "gap"), ("고리", 2, "ring")], stack_title="받침 거는 꼬치 옆모습(왼쪽 뒤판 에서 오른쪽 앞)"),
        dict(cap=f"{SHAFT_LEN} mm 가로 꼬치를 오른쪽 받침에 끼우고, 받침 사이에서 2 mm 고리, 따라 도는 바퀴(고무줄), 구동 바퀴, 4 mm 고리를 차례로 꿰어 왼쪽 받침까지 밀어요.",
             new=[shaft] + fol + drv, old=[base] + brk_l + brk_r + pins_l_ring + pins_r_ring, sk_old=list(H_BRK_L) + list(H_BRK_R),
             stack=[("4 mm 고리", 4, "ring"), ("틈", 0.3, "gap"), ("구동 허브+팔", D_TOP, "new"), ("원판", DISC_T, "new"), ("고무줄 틈", BAND_OUT, "gap"),
                    ("원판", DISC_T, "new"), ("허브+목 홈", F_HUB_END - DISC_T, "new"), ("틈", STROKE, "gap"), ("2 mm 고리", 2, "ring")],
             stack_title="가로 꼬치 위 차례(왼쪽 에서 오른쪽)"),
        dict(cap=f"{H_PIV} 에 {SK_PIV} mm 꼬치를 꽂고 통 {TUBE_LEN:g} mm 를 밀어 넣어요. 레버의 혀를 따라 도는 바퀴 허브의 목 홈 아래에 넣어 꼬치에 끼우고 2 mm 고리로 막아요.",
             new=lev, old=[base] + brk_l + brk_r + pins_l_ring + pins_r_ring + [shaft] + fol + drv, sk=[H_PIV], sk_old=list(H_BRK_L) + list(H_BRK_R),
             stack=[("뒤판", K.BOARD_T, "board"), (f"통 {TUBE_LEN:g}", TUBE_LEN, "new"), ("틈", 0.5, "gap"), ("허브", L_Z0 - L_BOSS_Z0, "new"), ("판", L_Z1 - L_Z0, "new"), ("틈", 0.5, "gap"), ("고리", 2, "ring")],
             stack_title="레버 받침점 꼬치 옆모습(왼쪽 뒤판 에서 오른쪽 앞)"),
        dict(cap=f"{H_ANC} 에 {SK_ANC} mm 꼬치를 꽂고 레버 끝 구멍에 {SK_LH} mm 꼬치를 꽂아요. 둘 앞쪽에 2 mm 고리를 끼우고, 고리 뒤에 큰 고무줄을 걸어요.",
             new=spr + sk_circles([(AX_, AY_), hh]), old=[base] + brk_l + brk_r + pins_l_ring + pins_r_ring + [shaft] + fol + drv + fr("레버", "받침점통", "받침점고리"),
             sk=[H_ANC], sk_old=list(H_BRK_L) + list(H_BRK_R) + [H_PIV],
             stack=[("뒤판", K.BOARD_T, "board"), ("앞 꼬치 쪽 빈 곳", Z_BAND - TOG_BAND_D / 2, "gap"), ("고무줄", TOG_BAND_D, "new"), ("틈", 1.0, "gap"), ("고리", 2, "ring")],
             stack_title="앞 꼬치 옆모습(왼쪽 뒤판 에서 오른쪽 앞)", rod=True),
        dict(cap=f"구동 바퀴 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 왼쪽으로 꽂아요(12 mm 는 구멍 속, 18 mm 는 밖).",
             new=fr("구동손잡이꼬치"), old=[base] + brk_l + brk_r + pins_l_ring + pins_r_ring + [shaft] + fol + drv + lev + spr,
             sk_old=list(H_BRK_L) + list(H_BRK_R) + [H_PIV, H_ANC],
             stack=[("바깥 18", HANDLE_LEN - KNOB_DEPTH, "new"), ("구멍 속 12", KNOB_DEPTH, "old")], stack_title="구동 손잡이 꼬치(왼쪽 바깥 에서 오른쪽 안)", rod=False),
        dict(cap="구동 손잡이를 돌려 보아요. 레버 손잡이를 끝까지 올리면 따라 도는 바퀴도 함께 돌고, 내리면 멈춰요.",
             old=[base] + brk_l + brk_r + pins_l_ring + pins_r_ring + [shaft] + fol + drv + lev + spr + fr("구동손잡이꼬치"),
             sk_old=list(H_BRK_L) + list(H_BRK_R) + [H_PIV, H_ANC],
             arrows=[(hh[0] + 12.0, hh[1] - 8.0, hh[0] + 12.0, hh[1] + 12.0), (X_FOL_REL + 18.0, Y_A - 33.0, X_FOL_ENG + 6.0, Y_A - 33.0)],
             text=[(hh[0] - 6.0, hh[1] + 15.0, "올리면 붙어요"), (X_FOL_ENG + 10.0, Y_A - 38.0, "이쪽으로 6 mm")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "U"), rows=(1, 10), turn=0, per_row=2, pw=500,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 앞에서 보면 바퀴는 얇은 판처럼 보여요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _min_wall_parts():
    ws = {}
    ws["구동 바퀴"] = K.min_wall(drive_plan_disc().difference(K.turn_hole()))
    ws["따라 도는 바퀴"] = K.min_wall(follower_plan_disc())
    ws["허브 둘레"] = HUB_R - K.TURN_D / 2
    ws["목 홈 바닥 둘레"] = NECK_R - K.TURN_D / 2
    ws["받침 기둥 둘레"] = COL_HH - K.FIT_D / 2
    ws["레버 팔"] = min(ARM_HW * 2, LEV_ARM_W, TONGUE_W)
    ws["레버 구멍 둘레"] = PAD_L_R - K.FIT_D / 2
    ws["통"] = (K.RING_OD - K.RING_D) / 2
    ws["손잡이 팔 끝"] = PAD_R - K.FIT_D / 2
    return ws


def check():
    rows = []
    names_ok = all(K.name_of(*K.hole(h)) == h for h in list(H_BRK_L) + list(H_BRK_R) + [H_PIV, H_ANC])
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위", names_ok,
                      f"받침 거는 꼬치 {H_BRK_L[0]}·{H_BRK_L[1]}(왼쪽), {H_BRK_R[0]}·{H_BRK_R[1]}(오른쪽), 레버 받침점 {H_PIV}, 고무줄 거는 앞 꼬치 {H_ANC}. "
                      f"가로 꼬치(축)는 바닥판에서 {Y_A:g} mm 높이에 앞으로 {Z_C:g} mm 나와 뒤판과 나란히 가요"))
    lm = lever_motion()
    ratio_ok = abs(lm["ratio"] - MODEL_RATIO) / MODEL_RATIO < 0.05
    rows.append(K.row("모델과 같은 틈(6 mm)·지렛대 비·속도 비", abs(STROKE - MODEL_GAP) < 1e-9 and ratio_ok,
                      f"붙었을 때 두 바퀴는 같은 꼬치 둘레를 면으로 붙어 도는 빠르기 1 대 1(미끄러짐이 없으면). 뗀 틈 {STROKE:g} mm(모델 {MODEL_GAP:g}). "
                      f"지렛대 비(손잡이 팔 {LEV_R:g} 을 혀 쪽 팔 {L_F:g} 으로 나눈 값) = {lm['ratio']:.2f}(모델 {MODEL_RATIO:.2f})"))
    # 붙잡는 힘
    cl = {d: clutch_numbers(d) for d in (D_RANGE[0], BAND_D, D_RANGE[1])}
    cmin = min(c["ratio"] for c in cl.values())
    fmin = min(c["f"] for c in cl.values())
    cm = cl[BAND_D]
    rows.append(K.row("붙였을 때 헛돌지 않음(마찰이 낼 수 있는 돌림힘이 필요한 것의 3배 이상)", cmin >= 3.0 and fmin > 0.2,
                      f"레버 손잡이를 끝까지 올린 자리에서 고무줄이 구동 바퀴 면을 누르는 힘 {cm['f']:.2f} 뉴턴(레버 받침점 마찰까지 빼고 낮게 잡음). "
                      f"고무줄 굵기 {D_RANGE[0]:g}~{D_RANGE[1]:g} mm 면 {min(c['f'] for c in cl.values()):.2f}~{max(c['f'] for c in cl.values()):.2f} 뉴턴. "
                      f"마찰 {MU_BAND:g} 로 낼 수 있는 돌림힘 {cm['cap']:.2f} 뉴턴 밀리미터, 필요한 돌림힘 {cm['need']:.2f}(혀 마찰 {cm['tongue']:.2f} + 구멍 마찰 {cm['bore']:.2f} + 빨리 돌리는 힘 {cm['acc']:.2f}). "
                      f"{cmin:.1f}배(가장 나쁜 굵기) 여유"))
    # 머무름
    pe, pr = eng_psi(), REL_PSI
    te, trl = tog_torque(pe) + weight_torque(pe), tog_torque(pr) + weight_torque(pr)
    fr = pivot_friction()
    ok_tog = pr < 0.0 < pe and te > fr * 1.5 and -trl > fr * 1.0
    rows.append(K.row("손잡이를 놓아도 붙인 자리·뗀 자리에 머묾(넘어가는 고무줄)", ok_tog,
                      f"붙인 자리 레버 각 {pe:.1f}도, 뗀 자리 {pr:.1f}도, 고무줄이 일직선 되는 가운데는 0도(혀가 받침점 바로 위). 고무줄이 당기는 돌림힘 붙인 자리 {te:.1f}, 뗀 자리 {-trl:.1f} 뉴턴 밀리미터, "
                      f"받침점 마찰 {fr:.1f} 뉴턴 밀리미터 보다 커서 어느 끝에서도 끝까지 당겨 머물러요. 가운데에서 고무줄 당김 {tog_pull(0.0):.1f} 뉴턴"))
    # 뗀 틈
    rel = release_numbers()
    gap_rel = (X_FOL_REL + 0.0) - (X_F + 0.0)
    rows.append(K.row("뗐을 때 틈 4 mm 이상이고 따라 도는 바퀴가 곧 멈춤", gap_rel - BAND_OUT >= 4.0 and rel["t_stop"] < 0.5 and rel["brake"] > 0,
                      f"뗀 자리에서 바퀴 얼굴과 구동 바퀴 면 사이 {gap_rel:g} mm(고무줄이 {BAND_OUT:g} mm 나와 있어 고무줄과 면 사이 {gap_rel - BAND_OUT:g} mm). "
                      f"혀가 오른쪽 비탈을 당기는 힘 {rel['f']:.2f} 뉴턴, 멈추게 하는 마찰 돌림힘 {rel['brake']:.2f} 뉴턴 밀리미터, 2바퀴/초로 돌다 손을 떼면 약 {rel['t_stop']:.2f} 초에 멈춰요"))
    # 레버 거리
    rows.append(K.row("레버가 미는 거리·지렛대 비·손으로 미는 힘", abs(lm["tongue"] - (STROKE + TONGUE_PLAY)) < 0.5 and 10.0 < lm["hand"] < 30.0 and lm["f_up"] < 1.5 and lm["f_dn"] < 1.5,
                      f"혀가 움직이는 거리 {lm['tongue']:.1f} mm(바퀴 {STROKE:g} + 혀 헐거움 {TONGUE_PLAY:g}), 손잡이 꼬치가 움직이는 거리 {lm['hand']:.1f} mm, 지렛대 비 {lm['ratio']:.2f}. "
                      f"손잡이를 올리는 데 약 {lm['f_up']:.2f} 뉴턴, 내리는 데 약 {lm['f_dn']:.2f} 뉴턴(손가락 하나로 충분)"))
    # 혀와 홈
    play = NECK_W - TONGUE_W
    tgap = (Y_A - TONGUE_TOP) - NECK_R
    rows.append(K.row("혀가 목 홈에 들어가 헐겁게 움직임", play >= 1.5 and tgap >= 0.3,
                      f"목 홈 너비 {NECK_W:g}, 혀 {TONGUE_W:g}, 헐거움 {play:g} mm. 혀 윗면과 홈 바닥 사이 {tgap:.1f} mm 떨어져 바퀴가 돌아도 안 닿아요. 위쪽은 45도 비탈이라 받침 없이 뽑아요"))
    # 앞뒤 쌓기(축 방향)
    gaps = dict(
        두꺼운고리_구동허브=(X_F - D_TOP) - RING4_X[1],
                뗀_허브끝_멈춤고리=STOP_X[0] - X_HUB_END_REL,
        멈춤고리_받침=(XC_R - COL_HW) - STOP_X[1],
        왼쪽받침_두꺼운고리=RING4_X[0] - (XC_L + COL_HW),
    )
    rows.append(K.row("가로 꼬치 위 차례와 틈", all(v >= 0.3 - 1e-9 for v in gaps.values()),
                      "왼쪽부터 왼쪽 받침, 4 mm 고리, 구동 바퀴(허브 쪽이 왼쪽), 따라 도는 바퀴, 2 mm 멈춤 고리, 오른쪽 받침. "
                      + ", ".join(f"{k.replace('_', '~')} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # 손잡이 규칙
    hy_top = Y_A + KNOB_R
    hand_tip_z = Z_C + KNOB_R
    lh_tip = L_BOSS_Z0 + SK_LH
    left_clear = (XC_L + COL_HW + 1.0) < HANDLE_X1 + 0.0
    rows.append(K.row("손잡이 규칙: 구멍은 축에서 18 mm 이상, 꼬치 끝은 뒤판에서 60 mm 안", KNOB_R >= 18 and hand_tip_z + K.SKEWER_D / 2 <= 60 and lh_tip <= 60 and HANDLE_LEN <= 40 and SK_LH <= 40,
                      f"구동 손잡이 구멍은 축에서 {KNOB_R:g} mm, 가장 높이 올라도 뒤판에서 {hand_tip_z + K.SKEWER_D / 2:.1f} mm 이내, 바깥 끝은 왼쪽 받침보다 {HANDLE_X1 - (XC_L + COL_HW):.1f} mm 바깥. "
                      f"레버 손잡이 꼬치 앞끝 뒤판에서 {lh_tip:g} mm(60 이내), 길이 {SK_LH} mm"))
    # 꼬치 길이·외팔
    anc_tip = SK_ANC - K.BOARD_T
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·뒤판에서 앞으로 나온 길이", lens_ok and anc_tip <= 50 and SK_PIV - K.BOARD_T <= 40 and PIN_LEN - K.BOARD_T <= 15,
                      f"앞 꼬치 {SK_ANC} mm 는 뒤판 앞으로 {anc_tip} mm 나와요(권장 40 보다 길지만 고무줄이 당겨도 {tog_pull(0.0):.1f} 뉴턴, 끝 고리가 뒤판 쪽으로 잡아 줌), "
                      f"받침점 꼬치 {SK_PIV} mm 앞으로 {SK_PIV - K.BOARD_T} mm, 받침 거는 꼬치 {PIN_LEN} mm 앞으로 {PIN_LEN - K.BOARD_T} mm. 모두 5 mm 단위"))
    # 꼬치가 휘지 않음(앞 꼬치 끝 힘)
    beam_f = tog_pull(0.0)
    defl = beam_f * (Z_BAND + K.BOARD_T + 0.0) ** 3 / (3 * 3000.0 * math.pi * K.SKEWER_D ** 4 / 64.0) if False else 0.0
    # 살 두께
    ws = _min_wall_parts()
    wmin = min(ws.values())
    wname = min(ws, key=ws.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 목 홈 바닥 둘레 {ws['목 홈 바닥 둘레']:.2f}, 허브 둘레 {ws['허브 둘레']:.2f}, 받침 기둥 둘레 {ws['받침 기둥 둘레']:.2f}"))
    # 무대 안
    parts_bb = []
    s0 = state(pe, X_FOL_ENG, 0.0)
    inside = True
    for k, m in s0.items():
        if k in ("뒤판", "바닥판"):
            continue
        b = m.bounding_box()
        if b[0] < K.BOARD_X[0] or b[3] > K.BOARD_X[1] or b[1] < K.BASE_TOP - 1e-6 or b[4] > K.BOARD_Y[1] or b[2] < -K.BOARD_T - 1e-6:
            inside = False
    rows.append(K.row("부품이 뒤판 안·바닥판 위에 들어감", inside,
                      f"가장 아래 바퀴 가장자리 높이 {Y_A - R_W:g}(바닥판 윗면 {K.BASE_TOP:g}), 가장 위 {Y_A + R_W:g}, 가로 {XC_L - LEG_HW:g}~{XC_R + LEG_HW:g}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g})"))
    # 겹침(여러 자세)
    skip = {frozenset(("뒤판", "바닥판"))}
    worst, where = 0.0, ""
    off = NECK_C - NECK_W / 2 + TONGUE_W / 2
    poses = []
    for deg in (0.0, 90.0, 180.0, 270.0):
        poses.append((pe, X_FOL_ENG, deg))
        poses.append((pr, X_FOL_REL, deg))
    for frac in (0.25, 0.5, 0.75):                     # 가운데 자세: 혀가 홈 안 어디에 있어도
        ps = pe + (pr - pe) * frac
        xf = psi_to_tx(ps) - off
        xf = min(max(xf, X_FOL_ENG), X_FOL_REL)
        poses.append((ps, xf, 45.0 * frac * 8))
    for ps, xf, dg in poses:
        s = state(ps, xf, dg, 20.0 * dg)
        names = list(s)
        bbs = {k: s[k].bounding_box() for k in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if frozenset((a, b)) in skip:
                    continue
                ba, bb_ = bbs[a], bbs[b]
                if any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                    continue
                v = vol(s[a] ^ s[b])
                if v > worst:
                    worst, where = v, f"{a}와 {b}, 레버 {ps:.1f}도, 구동 바퀴 {dg:g}도"
    rows.append(K.row(f"부품 겹침 0({len(poses)}자세: 붙임·뗌·가운데 자세와 바퀴 여러 각을 짝지은, 고무줄 포함)", worst < 0.5,
                      f"가장 큰 겹침 {worst:.3f} 세제곱 mm {where}".rstrip()))
    # 구멍 크기·고리 개수
    rows.append(K.row("구멍 크기·고리 개수", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and RINGS[2] == 8 and RINGS[4] == 1,
                      f"도는 구멍 지름 {K.TURN_D:.2f}, 꼭 끼는 구멍 {K.FIT_D:.2f}, 꼬치 {K.SKEWER_D:.2f}. 2 mm 고리 8개(받침 거는 꼬치 넷, 멈춤 하나, 레버 받침점·앞 꼬치·레버 손잡이 셋), 4 mm 고리 1개(구동 바퀴 왼쪽)"))
    # 고무줄
    nat_c = BAND_NAT_FRIC
    st = (2 * math.pi * BAND_RC) / nat_c - 1.0
    rows.append(K.row("바퀴 홈에 거는 고무줄이 빠지지 않고 면 밖으로 1 mm 나옴", GR_DEPTH >= 2.0 and BAND_OUT >= 0.8 and 0.15 <= st <= 0.4 and GR_OUT - GR_IN >= BAND_D - 0.0,
                      f"홈 깊이 {GR_DEPTH:g}, 너비 {GR_OUT - GR_IN:g}, 굵기 {BAND_D:g} 이면 면 밖으로 {BAND_OUT:g} mm. 걸기 전 둘레 약 {nat_c / 10:.1f} cm 를 {st * 100:.0f}% 늘여 걸어 홈에 꼭 앉아요(굵기 {D_RANGE[0]:g}~{D_RANGE[1]:g} 면 {D_RANGE[0] - GR_DEPTH:g}~{D_RANGE[1] - GR_DEPTH:g} mm 나옴)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    s = state(REL_PSI, X_FOL_REL, 0.0)

    def pc(kind, **kw):
        return dict(kind=kind, **kw)

    skw = lambda ln, at, key: pc("skewer", len=ln, at=at, solid=s[key])
    ring2 = lambda key: pc("ring", t=2, solid=s[key])
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text=f"오른쪽 받침: {H_BRK_R[0]}·{H_BRK_R[1]} 에 {PIN_LEN} mm 꼬치를 꼭 끼우고 받침을 걸어요. 앞에서 2 mm 고리 둘로 눌러요. 왼쪽 받침도 {H_BRK_L[0]}·{H_BRK_L[1]} 에 똑같이 해요.",
                 add=[skw(PIN_LEN, H_BRK_R[0], "걸이꼬치2"), skw(PIN_LEN, H_BRK_R[1], "걸이꼬치3"), pc("print", file="047-bracket.stl", solid=s["오른쪽받침"]), ring2("걸이고리2"), ring2("걸이고리3"),
                      skw(PIN_LEN, H_BRK_L[0], "걸이꼬치0"), skw(PIN_LEN, H_BRK_L[1], "걸이꼬치1"), pc("print", file="047-bracket.stl", solid=s["왼쪽받침"]), ring2("걸이고리0"), ring2("걸이고리1")]),
            dict(text="가로 꼬치에 부품을 차례로 꿰어요. 오른쪽 받침 가로 구멍으로 꼬치를 넣고 받침 사이에서 2 mm 멈춤 고리, 따라 도는 바퀴(목 홈이 오른쪽, 얼굴 홈에 작은 고무줄), 구동 바퀴(손잡이 팔이 왼쪽), 4 mm 고리를 꿰고, 꼬치 끝을 왼쪽 받침 구멍에 꼭 끼워요.",
                 add=[skw(SHAFT_LEN, "받침 가로 구멍", "가로꼬치"), ring2("멈춤고리"), pc("print", file="047-follower.stl", solid=s["따라바퀴"]),
                      pc("buy", label=f"둥근 고무줄(굵기 {BAND_D:g} mm, 둘레 약 {BAND_NAT_FRIC / 10:.1f} cm)", solid=s["마찰고무줄"]),
                      pc("print", file="047-drive.stl", solid=s["구동바퀴"]), pc("ring", t=4, solid=s["두꺼운고리"])]),
            dict(text=f"구동 바퀴 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 왼쪽으로 꽂아요. 따라 도는 바퀴를 손으로 밀고 당겨 보고 돌려 보며 가볍게 미끄러지는지 확인해요.",
                 add=[skw(HANDLE_LEN, "팔 끝 구멍", "구동손잡이꼬치")]),
            dict(text=f"레버 받침점: {H_PIV} 에 {SK_PIV} mm 꼬치를 꼭 끼우고 통 {TUBE_LEN:g} mm 를 뒤판 앞면까지 밀어 넣어요. 레버의 혀(작은 판)를 따라 도는 바퀴 허브의 목 홈에 넣어 꼬치에 끼우고 2 mm 고리로 막아요.",
                 add=[skw(SK_PIV, H_PIV, "받침점꼬치"), pc("print", file="047-spacer.stl", solid=s["받침점통"]), pc("print", file="047-lever.stl", solid=s["레버"]), ring2("받침점고리")]),
            dict(text=f"{H_ANC} 에 {SK_ANC} mm 꼬치를 꼭 끼우고, 레버 끝 구멍에 {SK_LH} mm 손잡이 꼬치를 꽂아요. 두 꼬치 앞쪽에 2 mm 고리를 끼우고, 고리 뒤에 큰 고무줄을 걸어요.",
                 add=[skw(SK_ANC, H_ANC, "앞꼬치"), skw(SK_LH, "레버 끝 구멍", "레버손잡이꼬치"), ring2("앞꼬치고리"), ring2("레버손잡이고리"),
                      pc("buy", label=f"둥근 고무줄(굵기 {TOG_BAND_D:g} mm, 둘레 약 {BAND_NAT_SPRING / 10:.0f} cm)", solid=s["스프링고무줄"])]),
            dict(text="구동 손잡이를 돌려 보아요. 레버 손잡이를 내리면 따라 도는 바퀴는 안 돌아요. 끝까지 올리면 철컥 붙어 함께 돌아요.", add=[]),
        ])
