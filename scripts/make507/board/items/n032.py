# 032 마찰 바퀴 (구멍판·출력만으로) — 작은 바퀴와 큰 바퀴의 테를 맞대어 마찰로만 돌려요.
# 따라 만든 3D 모델: src/mm507/models/m032.ts, 설계표: docs/mm507-sheets/032.md
#
# 모델: 작은 바퀴 반지름 0.7(35 mm)·큰 바퀴 1.2(60 mm), 지름 비 7 : 12, 접촉점에서 테두리 속도가 같아 서로 반대로 돌아요.
# 여기서는 0.8 배로 줄여(28 mm · 48 mm, 지름 비 7 : 12 그대로) 위아래로 세웠어요. 큰 바퀴가 위, 작은 바퀴(손잡이)가 아래예요.
#   · 두 바퀴 테 홈(V 홈)에 둥근 고무줄(굵기 3 mm)을 감아 타이어로 써요. 고무줄이 테 밖으로 1 mm 나와서 서로 닿아요.
#   · 작은 바퀴 축은 뒤판 K3 에 꽂은 꼬치. 큰 바퀴 축은 받침판의 위아래로 긴 홈(23번 본보기)에 끼워 위아래로 미끄러져요.
#     큰 바퀴가 제 무게로 작은 바퀴 위에 내려앉아 눌러 줘요(홈이 위아래라 무게가 곧바로 눌러 주고 홈에 끼지 않아요).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
# 앞뒤(z) 쌓기: 받침판 발 0~4 · 판 4~8 · 바퀴 14.5~26.5 · (작은 바퀴) 손잡이 팔 26.5~32.5 / (큰 바퀴) 앞 허브 26.5~32.5 · 앞 고리 33~35
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 32
NAME = "마찰 바퀴"
MODEL = "m032"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_R1, MODEL_R2 = 0.7 * K.UNIT, 1.2 * K.UNIT          # 35, 60 mm (타이어까지)
MODEL_C = MODEL_R1 + MODEL_R2                              # 중심 거리 95 mm
MODEL_RATIO = 0.7 / 1.2                                    # 속도 비 = 지름 비

# ═════════════════ 자리 ═════════════════
H_S = "K3"                                                 # 작은(구동) 바퀴 축 구멍
H_P = ["K9", "K13"]                                        # 받침판을 거는 꼬치 구멍
XS, YS = K.hole(H_S)                                       # (0, 40)
POSTS = [K.hole(h) for h in H_P]                           # (0, 100), (0, 140)

# ═════════════════ 바퀴 ═════════════════
RO1, RO2 = 27.0, 47.0                                      # 테 바깥 반지름(고무줄 빼고)
GW = 3.0                                                   # 홈 바닥 폭 = 고무줄 굵기
DEPTH = 2.0                                                # 홈 깊이(45° 옆면이라 받침 없이 뽑혀요)
W = 12.0                                                   # 바퀴 두께
TIRE_D = 3.0                                               # 둥근 고무줄 굵기(2.5~3.5 mm 가능)
D_RANGE = (2.5, 3.5)
RB1, RB2 = RO1 - DEPTH, RO2 - DEPTH                        # 홈 바닥 반지름
LIP = (W - (GW + 2 * DEPTH)) / 2                           # 홈 옆 날 두께
R1T, R2T = RB1 + TIRE_D, RB2 + TIRE_D                      # 타이어 바깥 반지름(28, 48)
HUB1, HUB2 = 9.0, 11.0                                     # 허브 둘레 반지름
WIN_GAP1, WIN_GAP2 = 2.5, 4.5                              # 바퀴 테(홈 바닥 안쪽 살) 두께(큰 바퀴는 무게를 늘리려고 두껍게)
WIN1, WIN2 = RB1 - WIN_GAP1, RB2 - WIN_GAP2                  # 창 바깥 반지름
SP1 = dict(n=4, w=10.0, deg0=0.0)                          # 작은 바퀴 바퀴살(손잡이 팔 아래 0°·90°·180°·270°)
SP2 = dict(n=6, w=9.0, deg0=30.0)                          # 큰 바퀴 바퀴살(30°, 90°, …)
BOSS_R, BOSS_T = 7.0, 6.0                                  # 큰 바퀴 앞 허브(구멍 길이를 늘려 바퀴가 덜 기울게)
ARM_L, ARM_W, PAD_R, ARM_T = 19.0, 10.0, 6.5, 6.0          # 손잡이 팔(축에서 꼬치 구멍까지 19 mm)
HANDLE_LEN = 40
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42                  # 100원 동전 지름·두께·무게(g)
POCKET_DEG = (60.0, 180.0, 300.0)                          # 동전 주머니 셋(바퀴살 사이 창 위, 120° 씩 → 균형)
POCKET_R = 27.0                                            # 주머니 가운데까지 거리
N_COIN, N_COIN_MAX = 3, 4                                  # 주머니마다 권장 동전 수(셋이 같게), 담을 수 있는 최대
POCKET_IN = COIN_D / 2 + 0.5                               # 주머니 안 반지름(동전이 쏙 들어감)
POCKET_WALL, POCKET_FLOOR = 2.4, 2.0
POCKET_OUT = POCKET_IN + POCKET_WALL
POCKET_DEPTH = 7.5                                         # 바닥 위 벽 높이(동전 4개까지)
POCKET_TOP = POCKET_FLOOR + POCKET_DEPTH                   # 바퀴 앞면에서 8
BAND_STRETCH = 0.20                                        # 고무줄을 홈에 걸 때 늘어나는 정도(20%)

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
PL_Z0, PL_Z1, FOOT = 4.0, 8.0, 4.0                         # 받침판 4~8, 발 0~4
Z0 = 14.5                                                  # 바퀴 뒷면(받침판 거는 꼬치 앞끝 z 14 보다 0.5 앞)
Z1 = Z0 + W                                                # 26.5
ZC = Z0 + W / 2                                            # 20.5 : 고무줄이 앉는 면
Z_FRONT0 = Z1 + ARM_T                                      # 32.5 (팔·앞 허브 앞면)
Z_RING_F = (Z_FRONT0 + 0.5, Z_FRONT0 + 2.5)                # 앞 고리 33~35
RING_T = 2.0
MOUNT_LEN = 20                                             # 받침판 거는 꼬치: z −6~14
SK_BACK = -K.BOARD_T
Z_MOUNT_TIP = SK_BACK + MOUNT_LEN                          # 14
Z_MOUNT_RING = (PL_Z1 + 0.5, PL_Z1 + 0.5 + RING_T)         # 8.5~10.5
SK_S_LEN = 45                                              # 작은 바퀴 축: z −6 ~ 39
SLIDE_Z0, SLIDE_LEN = 1.0, 35                              # 큰 바퀴 미끄럼 축: z 1 ~ 36
Z_RING_B = (2.0, 4.0)                                      # 미끄럼 축 뒤 고리(받침판 뒤)
SP_LONG = Z0 - 0.5                                         # 작은 바퀴 축 통: z 0 ~ 14
SP_SHORT_Z0, SP_SHORT_Z1 = PL_Z1 + 0.5, Z0 - 0.5           # 큰 바퀴 쪽 통: z 8.5 ~ 14
SP_SHORT = SP_SHORT_Z1 - SP_SHORT_Z0                       # 5.5
HANDLE_Z0 = Z0 + 0.5                                       # 손잡이 꼬치 뒤끝(바퀴 뒷면보다 0.5 앞)

# ═════════════════ 받침판 홈 ═════════════════
SLOT_LO, SLOT_HI = 110.0, 124.0                            # 큰 바퀴 축이 오르내리는 범위(y)
SLOT_X = 0.0
PLATE_HW = 7.0
FOOT_R = 6.0
PLATE = dict(cx=0.0, y0=POSTS[0][1], y1=POSTS[1][1], holes=POSTS, slot=(SLOT_X, SLOT_LO, SLOT_HI))

# ═════════════════ 재료 짐작(검사용) ═════════════════
RHO_PLA = 1.24                                             # g/cm³
INFILL = 0.55                                              # 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%
G_ACC = 0.00981                                            # N/g
MU_BORE = 0.40                                             # 꼬치와 바퀴 구멍 마찰계수(높게)
MU_TIRE = 0.40                                             # 고무줄 ↔ 고무줄 마찰계수(낮게 잡음)
MU_SLOT = 0.35                                             # 꼬치·고리 ↔ 받침판 마찰계수
MU_GROOVE = 0.35                                           # 고무줄 ↔ 홈 바닥
K_TIRE = 3.0                                               # 두 고무줄이 맞닿아 눌리는 단단함(N/mm, 짐작)
EA_BAND = 11.0                                             # 굵기 3 mm 고무줄 「늘어남 100% 가정 힘」N (굵기 2 mm 는 5 N)
TIP_BAND = 0.2                                             # 고무줄이 눌려 줄어드는 비율 무시 가능
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def rod(x, y, z0, z1, d=None, seg=48):
    return mf.Manifold.cylinder(z1 - z0, (d or K.SKEWER_D) / 2, circular_segments=seg).translate((x, y, z0))


def ring_m(x, y, z0, t=RING_T):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))).translate((x, y, z0))


def tube(length):
    """통(바깥 Ø10, 안 = 고리 구멍): 서서 뽑는다"""
    return mf.Manifold.cylinder(length, K.RING_OD / 2, circular_segments=64) - mf.Manifold.cylinder(length + 2, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))


# ═════════════════ 바퀴 ═════════════════
def window_shape(win_r, hub, n, w, deg0):
    """창(바퀴살 사이) 평면"""
    sp = unary_union([affinity.rotate(box(0, -w / 2, win_r + 3, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    wins = Point(0, 0).buffer(win_r, 128).difference(Point(0, 0).buffer(hub, 64)).difference(sp)
    return wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


def wheel_face(ro, win_r, hub, sp, arm=False, pockets=False):
    """바퀴 앞모습(창 + 꼬치 구멍 + 손잡이 팔 / 동전 주머니), 가운데 = 원점"""
    g = Point(0, 0).buffer(ro, 128).difference(window_shape(win_r, hub, **sp)).difference(K.turn_hole())
    if arm:
        g = unary_union([g, arm_plan()])
    if pockets:
        g = unary_union([g, pocket_plan()])
    return g


def arm_plan():
    g = unary_union([LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48), Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def pocket_centers():
    return [(POCKET_R * math.cos(math.radians(a)), POCKET_R * math.sin(math.radians(a))) for a in POCKET_DEG]


def pocket_plan():
    """동전 주머니 바깥 모양(앞에서 본 평면)"""
    return unary_union([Point(x, y).buffer(POCKET_OUT, 64) for x, y in pocket_centers()])


def pockets_solid():
    """바퀴 앞면(z = W) 위에 올라가는 주머니: 바닥판 2 + 벽, 안쪽은 동전 자리(바닥은 닫힘)"""
    m = None
    for x, y in pocket_centers():
        cup = (K.prism(Point(x, y).buffer(POCKET_OUT, 64), W - 0.01, W + POCKET_TOP)
               - K.prism(Point(x, y).buffer(POCKET_IN, 64), W + POCKET_FLOOR, W + POCKET_TOP + 1))
        m = cup if m is None else m + cup
    return m


def wheel_solid(ro, win_r, hub, sp, boss=False, arm=False, pockets=False):
    """뒷면이 바닥(z=0), 가운데 z. V 홈 45°(받침 없이 뽑힘). 앞에 허브(큰 바퀴) 또는 손잡이 팔(작은 바퀴)"""
    rb, zm = ro - DEPTH, W / 2
    m = rev([(0, 0), (ro, 0), (ro, zm - GW / 2 - DEPTH), (rb, zm - GW / 2), (rb, zm + GW / 2), (ro, zm + GW / 2 + DEPTH), (ro, W), (0, W)])
    m = m - K.prism(window_shape(win_r, hub, **sp), -1, W + 1)
    top = W
    if pockets:
        m = m + pockets_solid()
        top = W + POCKET_TOP
    if boss:
        m = m + K.prism(Point(0, 0).buffer(BOSS_R, 64), W - 0.01, W + BOSS_T)
        top = max(top, W + BOSS_T)
    if arm:
        m = m + K.prism(arm_plan(), W - 0.01, W + ARM_T)
        top = W + ARM_T
    m = m - K.prism(K.turn_hole(), -1, top + 1)
    if arm:
        m = m - K.prism(K.fit_hole(0, ARM_L), -1, top + 1)
    return m


def wheel_small():
    return wheel_solid(RO1, WIN1, HUB1, SP1, arm=True)


def wheel_big():
    return wheel_solid(RO2, WIN2, HUB2, SP2, boss=True, pockets=True)


def spacer_long():
    return tube(SP_LONG)


def spacer_short():
    return tube(SP_SHORT)


# ═════════════════ 받침판 ═════════════════
def slot_shape(sl=None):
    sx, s0, s1 = sl or PLATE["slot"]
    return LineString([(sx, s0), (sx, s1)]).buffer(K.TURN_D / 2, 32)


def plate_plan():
    sx, s0, s1 = PLATE["slot"]
    body = unary_union([LineString([(PLATE["cx"], PLATE["y0"]), (PLATE["cx"], PLATE["y1"])]).buffer(PLATE_HW, 48),
                        LineString([(sx, s0), (sx, s1)]).buffer(PLATE_HW, 48)])
    for hx, hy in PLATE["holes"]:
        body = body.difference(K.fit_hole(hx, hy))
    return body.difference(slot_shape())


def plate_face():
    return plate_plan().union(unary_union([Point(hx, hy).buffer(FOOT_R, 32).difference(K.fit_hole(hx, hy)) for hx, hy in PLATE["holes"]]))


def plate_asm():
    """조립 자리: 발 z 0~4(뒤판에 닿음), 판 4~8"""
    m = K.prism(plate_plan(), PL_Z0, PL_Z1)
    for hx, hy in PLATE["holes"]:
        m = m + K.prism(Point(hx, hy).buffer(FOOT_R, 48).difference(K.fit_hole(hx, hy)), 0, FOOT)
    return m


def plate_print():
    """판 앞면(z 8)이 바닥, 발이 위로 서게 뒤집는다. 가운데를 원점으로"""
    cy = (PLATE["y0"] + PLATE["y1"]) / 2
    return plate_asm().rotate((180, 0, 0)).translate((-PLATE["cx"], cy, PL_Z1))


# ═════════════════ 고무줄(타이어) ═════════════════
def band_path(rb, d):
    """홈 바닥 반지름 rb 에 놓인 굵기 d 고무줄 가운데 반지름"""
    return rb + d / 2


def tire_solid(rb, d=TIRE_D):
    """고무줄 고리(도넛), 가운데 = 원점, 면 가운데 z = 0"""
    rc = rb + d / 2 + 0.01
    pts = [(rc + d / 2 * math.cos(math.radians(a)), d / 2 * math.sin(math.radians(a))) for a in range(0, 360, 15)]
    return rev(pts, 128)


def band_nat_len(rb, d=TIRE_D, stretch=BAND_STRETCH):
    """홈에 걸기 전 고무줄 둘레(mm)"""
    return 2 * math.pi * band_path(rb, d) / (1 + stretch)


def protrusion(d):
    """고무줄이 테 밖으로 나온 양: 둥근 줄이 홈 바닥에 앉으면 윗면이 바닥에서 d 위(홈 폭 ≥ d 일 때)"""
    return d - DEPTH


# ═════════════════ 무게·누르는 힘 ═════════════════
def mass_g(m):
    return vol(m) / 1000.0 * RHO_PLA * INFILL


def coins_g():
    """권장 동전 무게(g): 주머니 셋 × N_COIN 개"""
    return len(POCKET_DEG) * N_COIN * COIN_G


def slider_mass():
    """큰 바퀴와 함께 오르내리는 것: 큰 바퀴(주머니 포함) + 동전 + 고무줄 + 뒤 고리 + 앞 고리 + 통 + 꼬치 (g)"""
    rings = 2 * mass_g(ring_m(0, 0, 0))
    band = math.pi * (TIRE_D / 2) ** 2 * 2 * math.pi * band_path(RB2, TIRE_D) / 1000.0 * 1.1
    skewer = math.pi * (K.SKEWER_D / 2) ** 2 * SLIDE_LEN / 1000.0 * 0.6
    return mass_g(wheel_big()) + band + rings + mass_g(spacer_short()) + skewer + coins_g()


def press_numbers():
    """(큰 쪽 무게 W, 누르는 힘 N, 접선힘 필요 Ft, 접선힘 가능 Fmax, 홈 마찰 f)"""
    w_ = slider_mass() * G_ACC
    r_a = K.TURN_D / 2
    lever = ZC - (PL_Z0 + PL_Z1) / 2
    n_ = w_
    for _ in range(30):
        ft = MU_BORE * (w_ + n_) * r_a / R2T                  # 큰 바퀴를 돌리는 데 드는 테두리 힘(구멍 마찰, 높게 잡음)
        f_slot = MU_SLOT * ft * (2 * lever / (PL_Z1 - PL_Z0) + 1.0)
        n_ = max(0.0, w_ - f_slot)
    return w_, n_, ft, MU_TIRE * n_, f_slot


W_BIG, N_PRESS, FT_NEED, FT_MAX, F_SLOT = press_numbers()
SQUEEZE = N_PRESS / K_TIRE                                  # 두 고무줄이 눌려 가까워지는 양
C_REST = R1T + R2T - SQUEEZE                                # 쉬는 자리 중심 거리
YB_REST = YS + C_REST                                       # 쉬는 자리 큰 바퀴 축 높이
YB_TAN = YS + R1T + R2T                                     # 고무줄이 막 닿는 높이(겹침 검사용)

# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="032-wheel-small.stl", label="작은 바퀴(손으로 돌리는 바퀴) + 손잡이 팔(한 몸)", count=1, make=wheel_small,
         pose="뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)는 필요 없어요(홈 옆면이 45° 기울어 있어요)"),
    dict(file="032-wheel-big.stl", label="큰 바퀴(따라 도는 바퀴, 앞 허브(바퀴 앞으로 튀어나온 짧은 통)·동전 주머니 셋 달림)", count=1, make=wheel_big,
         pose="뒷면(허브 반대쪽)을 바닥에 놓고 뽑아요. 서포트는 필요 없어요(홈 옆면이 45° 기울어 있어요). 주머니 바닥이 바퀴살 사이 창 위로 약 18 mm 걸쳐서 첫 층이 조금 처질 수 있어요. 처지면 서포트를 켜서 뽑아요"),
    dict(file="032-spacer-long.stl", label=f"통 {SP_LONG:g} mm(작은 바퀴 축용, 속 빈 통)", count=1, make=spacer_long, pose="서서 뽑아요"),
    dict(file="032-spacer-short.stl", label=f"통 {SP_SHORT:g} mm(큰 바퀴 축용, 속 빈 통)", count=1, make=spacer_short, pose="서서 뽑아요"),
    dict(file="032-plate.stl", label="받침판(위아래로 긴 홈 + 발 둘)", count=1, make=plate_print, pose="판 앞면이 아래, 발이 위로 서게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_S_LEN, count=1, use="작은 바퀴 축(뒤판 구멍에 꼭 끼움)", at=[H_S]),
    dict(len=SLIDE_LEN, count=1, use="큰 바퀴 미끄럼 축(받침판 홈에 끼움, 뒤판 구멍 아님)", at=[]),
    dict(len=MOUNT_LEN, count=2, use="받침판 거는 꼬치(뒤판에 꼭 끼움)", at=H_P),
    dict(len=HANDLE_LEN, count=1, use="손잡이(작은 바퀴 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 5, 4: 0}
BUY = [(f"100원 동전 — 큰 바퀴 앞 주머니 셋에 {N_COIN}개씩(눌러 주는 무게)", f"{len(POCKET_DEG) * N_COIN}개"),
       (f"둥근 고무줄(굵기 {TIRE_D:g} mm 안팎, 2.5~3.5 mm 가능) — 작은 바퀴용, 걸기 전 둘레 약 {band_nat_len(RB1) / 10:.0f} cm", "1개"),
       (f"둥근 고무줄(굵기 {TIRE_D:g} mm 안팎) — 큰 바퀴용, 걸기 전 둘레 약 {band_nat_len(RB2) / 10:.0f} cm", "1개")]

GUIDE = dict(
    principle="두 바퀴가 닿은 곳에서 바퀴 테를 감은 고무줄끼리 꽉 붙어 있어서(이 힘을 마찰이라고 해요), 작은 바퀴가 돌면 큰 바퀴도 따라 돌아요. "
              "닿은 곳이 같은 빠르기로 움직이니까 서로 반대로 돌아요. "
              f"작은 바퀴(고무줄까지 반지름 {R1T:g} mm)가 큰 바퀴(고무줄까지 반지름 {R2T:g} mm)보다 작아서 "
              f"큰 바퀴가 한 바퀴 돌 동안 작은 바퀴는 약 {R2T / R1T:.1f} 바퀴 돌아요({R2T:g} 나누기 {R1T:g}). 큰 바퀴는 위에서 자기 무게와 주머니에 넣은 동전 무게로 작은 바퀴를 눌러 줘서 헛돌지 않아요.",
    steps=[
        f"꼬치를 {SK_S_LEN} mm 1개, {SLIDE_LEN} mm 1개, {MOUNT_LEN} mm 2개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"받침판 준비하기: {SLIDE_LEN} mm 꼬치 뒤끝에서 1 mm 안쪽에 2 mm 고리를 눌러 끼워요. 판을 뒤집어 뒷면이 보이게 들고, 그 꼬치 앞쪽을 긴 홈에 뒤에서 앞으로 끼워요. 고리가 홈에 걸려요.",
        f"뒤판 {H_P[0]}·{H_P[1]} 구멍에 {MOUNT_LEN} mm 꼬치를 꼭 끼워요. 받침판 발 구멍 둘을 그 꼬치에 끼우고 앞에서 2 mm 고리를 1개씩 눌러 끼워요.",
        f"뒤판 {H_S} 구멍에 {SK_S_LEN} mm 꼬치를 꼭 끼워요(뒤끝은 뒤판 뒷면과 같게). 통 {SP_LONG:g} mm 를 뒤판 앞면까지 밀어 넣어요.",
        "두 바퀴 테 홈에 고무줄을 한 개씩 늘여 걸어요. 큰 바퀴 것이 더 길어요. 홈 한가운데에 앉아야 하고 꼬이면 안 돼요.",
        f"작은 바퀴를 {H_S} 꼬치에 끼워요. 팔이 앞으로 와요. 2 mm 고리를 팔 앞에 끼워요. 가볍게 돌아야 해요.",
        f"받침판 홈의 꼬치에 통 {SP_SHORT:g} mm 를 끼우고 큰 바퀴를 끼워요. 앞 허브(바퀴 앞으로 튀어나온 짧은 통)가 앞으로 와요. 2 mm 고리를 앞 허브 앞에 끼워요. 큰 바퀴는 아래로 내려와 작은 바퀴 위에 얹혀요.",
        f"큰 바퀴 앞의 동그란 주머니 셋에 100원 동전을 {N_COIN}개씩 넣어요. 세 주머니에 똑같이 넣어야 바퀴가 한쪽으로 기울지 않아요.",
        f"{HANDLE_LEN} mm 손잡이 꼬치를 작은 바퀴 팔 끝 구멍에 앞에서 꽂아요. 손잡이를 돌리면 큰 바퀴가 반대로 돌아요. 큰 바퀴를 손으로 살짝 들었다 놓아 봐요. 제 무게로 다시 내려앉아요. 헛돌면 주머니마다 동전을 1개씩 더 넣어요({N_COIN_MAX}개까지).",
    ],
    ask=["작은 바퀴를 열 바퀴 돌리면 큰 바퀴는 몇 바퀴 돌까요? 작은 바퀴와 큰 바퀴는 같은 방향으로 돌까요, 반대로 돌까요?",
         "큰 바퀴를 손으로 살짝 들고 돌리면 어떻게 될까요? 동전을 빼서 눌러 주는 힘이 약해지거나 고무줄을 빼면 어떻게 될까요?"],
    simplify=[
        "3D 모델은 작은 바퀴(반지름 35 mm)와 큰 바퀴(반지름 60 mm)가 옆으로 나란히 닿아요. 여기서는 0.8 배로 줄여(반지름 28 mm·48 mm, 크기 비 7 : 12 그대로) 위아래로 놓았어요. "
        f"큰 바퀴가 위에서 제 무게로 눌러 줘요. 바퀴만으로는 누르는 힘이 약해서(바퀴 무게 약 30 g) 큰 바퀴 앞에 100원 동전 주머니 셋을 한 몸으로 달았어요(3D 모델에는 없어요). 동전 {len(POCKET_DEG) * N_COIN}개를 넣으면 누르는 힘이 두 배 넘게 늘어요.",
        f"작은 바퀴 축은 {H_S} 구멍에 있고, 큰 바퀴 축은 받침판 홈을 따라 위아래로 {SLOT_HI - SLOT_LO:g} mm 움직여요(두 바퀴 중심 사이 거리는 3D 모델의 {MODEL_C:g} mm 에서 줄어 {R1T + R2T:g} mm 가 돼요).",
        "큰 바퀴 축은 뒤판 구멍 격자에 안 맞는 높이라서, 꼬치 둘로 뒤판에 거는 받침판의 긴 홈에 끼웠어요. 홈이 위아래라서 큰 바퀴의 무게가 곧바로 눌러 주는 힘이 돼요.",
        "3D 모델의 타이어(바퀴 둘레의 고무)는 바퀴 테 홈에 감은 둥근 고무줄로 만들었어요. 고무줄이 테 밖으로 1 mm 나와서 두 고무줄끼리 닿아요.",
        "손으로 돌릴 손잡이 팔(작은 바퀴 앞에 한 몸)과 손잡이 꼬치는 모델에 없어요. 모델의 돌림 화살표와 이름표 대신 손잡이로 돌려요.",
        "모델의 바퀴는 꼬치(축)에 끼어 같이 돌아요. 여기서는 꼬치가 멈춰 있고 바퀴가 그 둘레를 돌아요(바퀴 구멍이 꼬치보다 한쪽 0.2 mm 헐거워요). 바퀴 안쪽은 재료를 아끼려고 창을 뚫었어요.",
    ],
    note="바퀴는 뒷면을 바닥에 놓고 서서 뽑아요(홈 옆면이 45° 기울어 서포트가 필요 없어요). 받침판은 앞면을 바닥에 놓고 발이 위로 오게 뽑아요. "
         "속을 채우는 비율(채움)은 20% 이상, 바깥 벽은 3겹 이상으로 해요. 큰 바퀴가 무거울수록 잘 눌려요. 동전 주머니는 세 곳이 같은 무게여야 해요. 헛돌면 고무줄 바깥을 알코올 솜으로 닦아 기름기를 없애요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요. 바퀴를 한 바퀴 돌려 보아 고무줄이 홈에서 벗어나지 않는지 봐요.",
)


# ═════════════════ 조립 상태(겹침 검사·입체 그림용) ═════════════════
def board_m():
    m = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for hx, hy in [K.hole(h) for h in [H_S] + H_P]:
        m = m - rod(hx, hy, -K.BOARD_T - 1, 1, K.FIT_D)
    return m


def base_m():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


def handle_pt(deg=0.0):
    a = math.radians(90.0 + deg)
    return (XS + ARM_L * math.cos(a), YS + ARM_L * math.sin(a))


def handle_solid(deg=0.0):
    hx, hy = handle_pt(deg)
    return rod(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


def small_asm(deg=0.0):
    return wheel_small().rotate((0, 0, deg)).translate((XS, YS, Z0))


def big_asm(yb, deg=0.0):
    return wheel_big().rotate((0, 0, deg)).translate((SLOT_X, yb, Z0))


def state(yb, ds=0.0, db=0.0, with_tires=True):
    s = {}
    s["뒤판"], s["바닥판"] = board_m(), base_m()
    for k, (x, y) in enumerate(POSTS):
        s[f"걸이꼬치{k}"] = rod(x, y, SK_BACK, Z_MOUNT_TIP)
        s[f"걸이고리{k}"] = ring_m(x, y, Z_MOUNT_RING[0], RING_T)
    s["받침판"] = plate_asm()
    # 큰 바퀴(미끄럼 축)
    s["미끄럼꼬치"] = rod(SLOT_X, yb, SLIDE_Z0, SLIDE_Z0 + SLIDE_LEN)
    s["뒤고리"] = ring_m(SLOT_X, yb, Z_RING_B[0], RING_T)
    s["짧은통"] = spacer_short().translate((SLOT_X, yb, SP_SHORT_Z0))
    s["큰바퀴"] = big_asm(yb, db)
    s["큰앞고리"] = ring_m(SLOT_X, yb, Z_RING_F[0], RING_T)
    # 작은 바퀴
    s["작은꼬치"] = rod(XS, YS, SK_BACK, SK_BACK + SK_S_LEN)
    s["긴통"] = spacer_long().translate((XS, YS, 0.0))
    s["작은바퀴"] = small_asm(ds)
    s["작은앞고리"] = ring_m(XS, YS, Z_RING_F[0], RING_T)
    s["손잡이꼬치"] = handle_solid(ds)
    if with_tires:
        s["작은타이어"] = tire_solid(RB1).translate((XS, YS, ZC))
        s["큰타이어"] = tire_solid(RB2).translate((SLOT_X, yb, ZC))
    s["동전"] = coins_solid(yb, N_COIN, db)
    return s


# ═════════════════ 그림 ═════════════════
def small_face(x=XS, y=YS, deg=0.0):
    return affinity.translate(affinity.rotate(wheel_face(RO1, WIN1, HUB1, SP1, arm=True), deg, origin=(0, 0)), x, y)


def big_face(x=SLOT_X, y=YB_REST, deg=0.0):
    return affinity.translate(affinity.rotate(wheel_face(RO2, WIN2, HUB2, SP2, pockets=True), deg, origin=(0, 0)), x, y)


def coins_face(x=SLOT_X, y=YB_REST, deg=0.0, n=N_COIN):
    """주머니 속 동전(앞에서 보면 동그라미)"""
    g = affinity.rotate(unary_union([Point(cx, cy).buffer(COIN_D / 2, 48) for cx, cy in pocket_centers()]), deg, origin=(0, 0))
    return affinity.translate(g, x, y) if n else Point(0, 0).buffer(0)


def coins_solid(yb, n=N_COIN, deg=0.0):
    """주머니마다 동전 n 개(입체): 바닥 위에 쌓음"""
    m = None
    for cx, cy in pocket_centers():
        for i in range(n):
            c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, circular_segments=48).translate((cx, cy, W + POCKET_FLOOR + 0.05 + i * COIN_T))
            m = c if m is None else m + c
    return m.rotate((0, 0, deg)).translate((SLOT_X, yb, Z0))


def tire_face(x, y, rb, d=TIRE_D):
    rc = rb + d / 2
    return Point(x, y).buffer(rc + d / 2, 128).difference(Point(x, y).buffer(rc - d / 2, 128))


def handle_c(deg=0.0):
    hx, hy = handle_pt(deg)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def draw_assembly():
    f = K.Fig(1020, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.6
    ox, oy = 290, 60 + 168 * sc
    f.at(ox, oy, sc)
    xa, ya, xb, yb = f.board(cols=("F", "P"), rows=(1, 15))
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.printed(plate_face(), 0.85)
    f.path(slot_shape(), "#fff8ec", "#9a3412", 0.9)
    for (x, y), nm in zip(POSTS, H_P):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 32), "#ffffff", "#c2410c", 1.0, 0.9)
        f.skewer_end(x, y, nm, dy=-9.0)
    yb_ = YB_REST
    f.printed(big_face(), 0.92)
    f.path(coins_face(), "#cbd5e1", "#475569", 0.8, 0.95)
    f.path(tire_face(SLOT_X, yb_, RB2), "#b91c1c", "#7f1d1d", 0.8, 0.9)
    f.printed(small_face(), 0.92)
    f.path(tire_face(XS, YS, RB1), "#b91c1c", "#7f1d1d", 0.8, 0.9)
    f.printed(affinity.translate(arm_plan(), XS, YS), 1.0, "hp2", 1.0)
    f.path(handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(XS, YS, H_S, dy=-11.0)
    f.skewer_end(SLOT_X, yb_, None, dy=0)
    f.arc_arrow(XS, YS, RO1 + 5.5, 150, 220)
    f.arc_arrow(SLOT_X, yb_, RO2 + 3.5, 25, -40)
    f.label(XS, YS + R1T + 0.5, 56, YS + R1T + 4, "고무줄이", "start")
    f.text(56, YS + R1T - 0.8, "닿는 곳", "t", "start")
    f.text(58, YS - 4, "작은 바퀴", "t", "start")
    f.text(58, YS - 8.5, "(손잡이, 반시계)", "s", "start")
    pcx, pcy = pocket_centers()[2]
    f.label(SLOT_X + pcx, yb_ + pcy, 58, 100, "동전 주머니", "start")
    f.text(58, 95.5, f"(동전 {N_COIN}개씩)", "s", "start")
    f.text(58, 150, "큰 바퀴", "t", "start")
    f.text(58, 145.5, "(시계)", "s", "start")
    hx, hy = handle_pt()
    f.label(hx, hy, -57, 79, "손잡이 꼬치", "start")
    f.label(SLOT_X, SLOT_HI, -57, 164, "받침판 홈(위아래로 미끄러져요)", "start")
    f.line(SLOT_X + 53, SLOT_LO, SLOT_X + 53, SLOT_HI, "arr", True, True)
    f.text(SLOT_X + 55, (SLOT_LO + SLOT_HI) / 2 + 3, f"위아래 {SLOT_HI - SLOT_LO:g} mm", "s", "start")
    f.text(SLOT_X + 55, (SLOT_LO + SLOT_HI) / 2 - 1.5, "제 무게로", "s", "start")
    f.text(SLOT_X + 55, (SLOT_LO + SLOT_HI) / 2 - 6, "내려앉아요", "s", "start")
    # 옆모습(가운데를 지나는 자름면): 가로 = 앞으로(z), 세로 = 위로(y), 앞모습과 같은 배율·같은 높이
    z0x = 730.0
    f.at(z0x, oy, sc)
    f.text(z0x - 36, 28, "옆에서 본 모습(가운데 자름면, 왼쪽이 뒤판)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, 12, 0, 168), "#e8d3b0", "#9a7b4f", 1.2)
    for (x, y) in POSTS:
        f.printed(box(0, y - FOOT_R, FOOT, y + FOOT_R), 1.0, sw=0.9)
        f.printed(box(Z_MOUNT_RING[0], y - K.RING_OD / 2, Z_MOUNT_RING[1], y + K.RING_OD / 2), 1.0, sw=0.9)
        f.path(box(SK_BACK, y - K.SKEWER_D / 2, Z_MOUNT_TIP, y + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(PL_Z0, PLATE["y0"] - PLATE_HW, PL_Z1, SLOT_LO - K.TURN_D / 2), 1.0, sw=0.9)
    f.printed(box(PL_Z0, SLOT_HI + K.TURN_D / 2, PL_Z1, PLATE["y1"] + PLATE_HW), 1.0, sw=0.9)
    # 큰 바퀴 쪽
    f.printed(box(Z_RING_B[0], yb_ - K.RING_OD / 2, Z_RING_B[1], yb_ + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(box(SP_SHORT_Z0, yb_ - K.RING_OD / 2, SP_SHORT_Z1, yb_ + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(wheel_section(RO2, yb_, BOSS_R, BOSS_T), 1.0, sw=0.9)
    for pcx, pcy in pocket_centers():
        if abs(pcx) < POCKET_OUT:
            hh = math.sqrt(POCKET_OUT ** 2 - pcx ** 2)
            f.printed(box(Z1, yb_ + pcy - hh, Z1 + POCKET_TOP, yb_ + pcy + hh), 1.0, sw=0.9)
    f.printed(box(Z_RING_F[0], yb_ - K.RING_OD / 2, Z_RING_F[1], yb_ + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(SLIDE_Z0, yb_ - K.SKEWER_D / 2, SLIDE_Z0 + SLIDE_LEN, yb_ + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9, 0.9)
    # 작은 바퀴 쪽
    f.printed(box(0, YS - K.RING_OD / 2, SP_LONG, YS + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(wheel_section(RO1, YS, None, 0.0), 1.0, sw=0.9)
    f.printed(box(Z1, YS - PAD_R, Z_FRONT0, YS + ARM_L + PAD_R), 1.0, "hp2", 1.0)
    f.printed(box(Z_RING_F[0], YS - K.RING_OD / 2, Z_RING_F[1], YS + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(SK_BACK, YS - K.SKEWER_D / 2, SK_BACK + SK_S_LEN, YS + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9, 0.9)
    f.path(box(HANDLE_Z0, YS + ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, YS + ARM_L + K.SKEWER_D / 2), "#c8a165", "#6b4f2a", 0.9)
    # 고무줄 자름면(빨강)
    for yy, rb in ((yb_, RB2), (YS, RB1)):
        for sg in (1, -1):
            f.path(Point(ZC, yy + sg * (rb + TIRE_D / 2)).buffer(TIRE_D / 2, 24), "#b91c1c", "#7f1d1d", 0.7)
    f.text(-K.BOARD_T / 2, 170.5, "뒤판", "s")
    f.text(PL_Z0 - 1.0, PLATE["y1"] + PLATE_HW + 3.0, "받침판", "s", "start")
    f.text(Z1 + 2.0, yb_ + 37.0, f"큰 바퀴 {W:g}", "s", "start")
    f.text(Z1 + POCKET_TOP + 1.0, yb_ + 20.0, "동전 주머니", "s", "start")
    f.text(Z1 + POCKET_TOP + 1.0, yb_ + 15.5, f"높이 {POCKET_TOP:g}", "s", "start")
    f.text(Z1 + 2.0, YS - 20.0, f"작은 바퀴 {W:g}", "s", "start")
    f.text(Z1 + 0.5, YS + ARM_L + PAD_R + 4.0, f"팔 {ARM_T:g}", "s", "start")
    f.text(Z_RING_F[1] + 1.0, YS + ARM_L - 8.0, f"손잡이 {HANDLE_LEN} mm", "s", "start")
    f.text(SK_BACK + SK_S_LEN + 1.0, YS - 1.0, f"축 {SK_S_LEN}", "s", "start")
    f.text(SLIDE_Z0 + SLIDE_LEN + 1.0, yb_ - 1.0, f"축 {SLIDE_LEN}", "s", "start")
    f.text(0.5, POSTS[0][1] - 9.0, "걸이 꼬치", "s", "start")
    f.text(0.5, POSTS[0][1] - 13.5, f"{MOUNT_LEN} mm", "s", "start")
    base = oy + 30
    f.text(20, base, "주황 빗금 = 출력 부품, 빨간 띠 = 고무줄(타이어), 갈색 = 꼬치, 파란 글자 = 꽂는 구멍 이름. 큰 바퀴는 제 무게와 동전 무게로 작은 바퀴 위에 내려앉아 눌러 줘요.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H_S} 에 {SK_S_LEN} mm(작은 바퀴 축), {H_P[0]}·{H_P[1]} 에 {MOUNT_LEN} mm 둘(받침판), 받침판 홈에 {SLIDE_LEN} mm(큰 바퀴 축), 손잡이 {HANDLE_LEN} mm. 얇은 고리 5개, 고무줄 2개, 100원 동전 {len(POCKET_DEG) * N_COIN}개.", "s", "start", px=True)
    f.text(20, base + 36, f"반지름 비 {R1T:g} : {R2T:g} = 7 : 12 라서 큰 바퀴가 한 바퀴 돌 때 작은 바퀴는 {R2T / R1T:.2f} 바퀴 돌아요. 두 바퀴는 서로 반대로 돌아요.", "s", "start", px=True)
    f.h = base + 56
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def wheel_section(ro, yc, boss_r, boss_t):
    """옆모습 자름면: 가운데를 지나는 면에서 바퀴살이 위·아래로 이어진 모양(홈 포함)"""
    rb, zm = ro - DEPTH, W / 2
    zz = [(0, ro), (zm - GW / 2 - DEPTH, ro), (zm - GW / 2, rb), (zm + GW / 2, rb), (zm + GW / 2 + DEPTH, ro), (W, ro)]
    up = [(Z0 + z, yc + r) for z, r in zz]
    dn = [(Z0 + z, yc - r) for z, r in reversed(zz)]
    g = Polygon(up + dn)
    if boss_r:
        g = unary_union([g, box(Z1, yc - boss_r, Z1 + boss_t, yc + boss_r)])
    return g


def draw_parts():
    f = K.Fig(1020, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    # 작은 바퀴
    s1 = 4.6
    f.at(205, 215, s1)
    f.text(205, 62, "① 작은 바퀴 + 손잡이 팔 (1개)", "t", px=True)
    f.printed(wheel_face(RO1, WIN1, HUB1, SP1, arm=False), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RB1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RO1, -RO1 - 3.0, RO1, -RO1 - 3.0, f"Ø{2 * RO1:g}(고무줄 빼고)", (0, 14))
    f.label(0, ARM_L, 30, ARM_L + 8, f"손잡이 구멍 Ø{K.FIT_D:g}", "start")
    f.label(-HUB1 * 0.5, -3, -RO1 - 1, -RO1 + 1, f"꼬치 구멍 Ø{K.TURN_D:g}", "start")
    f.text(205, 215 + s1 * RO1 + 50, f"바퀴 두께 {W:g} + 팔 {ARM_T:g}, 홈 바닥 지름 {2 * RB1:g}", "s", px=True)
    # 큰 바퀴
    s2 = 3.7
    f.at(715, 235, s2)
    f.text(715, 62, "② 큰 바퀴 (1개)", "t", px=True)
    f.printed(wheel_face(RO2, WIN2, HUB2, SP2, pockets=True), 0.95)
    f.path(coins_face(0, 0), "none", "#475569", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(BOSS_R, 64), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(RB2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RO2, -RO2 - 3.0, RO2, -RO2 - 3.0, f"Ø{2 * RO2:g}(고무줄 빼고)", (0, 14))
    f.label(-HUB2 * 0.5, 0, -RO2 + 4, -14, f"꼬치 구멍 Ø{K.TURN_D:g}", "start")
    f.label(BOSS_R * 0.7, BOSS_R * 0.7, 12, 18, f"앞 허브 Ø{2 * BOSS_R:g}, 길이 {BOSS_T:g}", "start")
    f.text(715, 235 + s2 * RO2 + 50, f"바퀴 두께 {W:g} + 앞 허브 {BOSS_T:g}, 홈 바닥 지름 {2 * RB2:g}", "s", px=True)
    f.text(715, 235 + s2 * RO2 + 68, f"점선 동그라미 = 100원 동전(Ø{COIN_D:g}). 주머니 안지름 {2 * POCKET_IN:g}, 벽 {POCKET_WALL:g}, 바닥 {POCKET_FLOOR:g}, 높이 {POCKET_TOP:g}", "s", px=True)
    Y3 = 530
    # 테 단면(홈)
    f.at(130, Y3 + 140, 11.0)
    f.text(130, Y3, "③ 테두리 단면(홈)", "t", px=True)
    prof = Polygon([(-W / 2, -1.0), (W / 2, -1.0), (W / 2, DEPTH), (GW / 2 + DEPTH, DEPTH), (GW / 2, 0), (-GW / 2, 0), (-GW / 2 - DEPTH, DEPTH), (-W / 2, DEPTH)])
    f.printed(prof)
    f.path(Point(0, TIRE_D / 2).buffer(TIRE_D / 2, 32), "#b91c1c", "#7f1d1d", 0.8)
    f.dimension(-W / 2 - 0.4, 0, -W / 2 - 0.4, DEPTH, f"깊이 {DEPTH:g}", (-20, 0))
    f.dimension(-GW / 2, -1.7, GW / 2, -1.7, f"바닥 {GW:g}", (0, 12))
    f.dimension(-GW / 2 - DEPTH, DEPTH + 1.6, GW / 2 + DEPTH, DEPTH + 1.6, f"입구 {GW + 2 * DEPTH:g}", (0, -8))
    f.text(130, Y3 + 230, f"고무줄 지름 {TIRE_D:g} mm 가 테 밖으로 {protrusion(TIRE_D):g} mm 나와요", "s", px=True)
    f.text(130, Y3 + 248, f"홈 옆 날 {LIP:g} mm, 홈 옆면이 45° 라 서포트 없이 뽑혀요", "s", px=True)
    # 받침판
    f.at(430, Y3 + 130, 3.0)
    cy = (PLATE["y0"] + PLATE["y1"]) / 2
    f.text(430, Y3, "④ 받침판 (1개, 앞모습)", "t", px=True)
    f.printed(affinity.translate(plate_face(), -PLATE["cx"], -cy))
    f.path(affinity.translate(slot_shape(), -PLATE["cx"], -cy), "#ffffff", "#9a3412", 1.0)
    for hx, hy in PLATE["holes"]:
        f.path(Point(hx - PLATE["cx"], hy - cy).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(PLATE_HW + 3, -(PLATE["y1"] - PLATE["y0"]) / 2, PLATE_HW + 3, (PLATE["y1"] - PLATE["y0"]) / 2, f"구멍 사이 {PLATE['y1'] - PLATE['y0']:g}", (36, 4))
    f.dimension(-PLATE_HW - 4, SLOT_LO - cy, -PLATE_HW - 4, SLOT_HI - cy, f"홈 {SLOT_HI - SLOT_LO + K.TURN_D:.1f}", (-28, 4))
    f.text(430, Y3 + 130 + 3.0 * 36, f"판 두께 {PL_Z1 - PL_Z0:g}, 발 {FOOT:g}(뒤판에 닿음)", "s", px=True)
    # 통
    f.at(690, Y3 + 130, 6.0)
    f.text(690, Y3, "⑤ 통 2개", "t", px=True)
    for xx, ln, nm in ((-7.0, SP_LONG, "긴 통"), (7.0, SP_SHORT, "짧은 통")):
        f.printed(box(xx - 5, 0, xx - K.RING_D / 2, ln))
        f.printed(box(xx + K.RING_D / 2, 0, xx + 5, ln))
        f.text(xx, -3.2, f"{nm} {ln:g}", "s")
    f.text(690, Y3 + 130 + 52, f"안쪽 Ø{K.RING_D:g}, 바깥 Ø10", "s", px=True)
    # 표
    x0, y0 = 40, 850
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 26 + 20 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  (구멍 {', '.join(sk['at'])})" if sk["at"] else "") + f"   {sk['use']}", "t", "start", px=True)
    yy = y0 + 26 + 20 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(걸이 꼬치 앞 2, 미끄럼 꼬치 뒤 1, 작은 바퀴 앞 1, 큰 바퀴 앞 1). 두꺼운 것 {RINGS[4]}개.", "t", "start", px=True)
    f.text(x0, yy + 22, f"고무줄: 굵기 {TIRE_D:g} mm 둥근 것 2개 — 작은 바퀴용(걸기 전 둘레 약 {band_nat_len(RB1) / 10:.0f} cm), 큰 바퀴용(약 {band_nat_len(RB2) / 10:.0f} cm).", "t", "start", px=True)
    f.text(x0, yy + 44, f"100원 동전 {len(POCKET_DEG) * N_COIN}개: 큰 바퀴 앞 주머니 셋에 {N_COIN}개씩(눌러 주는 무게).", "t", "start", px=True)
    yy += 22
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RO2:g} mm). 그림의 Ø 는 지름 표시예요.", "s", "start", px=True)
    f.h = yy + 70
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    base = box(-107, 5.5, 107, K.BASE_TOP)
    yb_ = YB_REST
    plate = plate_face().difference(slot_shape())
    ring_c = lambda pts: [Point(x, y).buffer(K.RING_OD / 2, 48) for x, y in pts]
    rings_p = ring_c(POSTS)
    sm, bg = small_face(), big_face()
    cn = coins_face()
    tires = [tire_face(XS, YS, RB1), tire_face(SLOT_X, yb_, RB2)]
    spl = Point(SLOT_X, yb_).buffer(K.RING_OD / 2 - 0.2, 48)
    spx = Point(XS, YS).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = handle_c().buffer(0.4)
    slider_sk = Point(SLOT_X, yb_).buffer(K.SKEWER_D / 2 + 0.4, 32)
    ax_a = [("뒤판", K.BOARD_T, "board"), ("틈(고리 2)", FOOT, "gap"), ("판 4", PL_Z1 - PL_Z0, "new")]
    steps = [
        dict(cap=f"{H_P[0]}·{H_P[1]} 에 {MOUNT_LEN} mm 꼬치를 꽂고 받침판을 끼운 뒤, 앞에서 2 mm 고리 2개로 눌러요. 홈에는 {SLIDE_LEN} mm 꼬치(뒤에 고리)를 먼저 끼워 둬요.",
             new=[plate] + [slider_sk], old=[base], sk=H_P, stack=ax_a, stack_title="받침판 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap=f"{H_S} 에 {SK_S_LEN} mm 꼬치를 꼭 끼우고, 통 {SP_LONG:g} mm 를 뒤판 앞면까지 밀어 넣어요.",
             new=[spx], old=[base, plate, slider_sk] + rings_p, sk=[H_S], sk_old=H_P,
             stack=[("뒤판", K.BOARD_T, "board"), (f"통 {SP_LONG:g}", SP_LONG, "new"), ("틈", 0.5, "gap")], stack_title="작은 바퀴 축 옆모습"),
        dict(cap="두 바퀴 테 홈에 고무줄을 하나씩 늘여 걸어요. 고무줄은 홈 한가운데에 앉아야 하고 테 밖으로 1 mm 나와요.",
             new=tires, old=[base, plate, slider_sk] + rings_p + [spx], sk_old=H_P + [H_S],
             stack=[("날", LIP, "old"), ("홈 7", GW + 2 * DEPTH, "new"), ("날", LIP, "old")], stack_title="바퀴 테두리 단면(고무줄이 홈에 앉아요)", rod=False),
        dict(cap=f"작은 바퀴를 {H_S} 꼬치에 끼우고 앞에 2 mm 고리를 끼워요. 팔이 앞으로 와요.",
             new=[sm, spx], old=[base, plate, slider_sk] + rings_p, sk_old=H_P + [H_S],
             stack=[("통", SP_LONG, "old"), ("", 0.5, "gap"), (f"바퀴 {W:g}", W, "new"), (f"팔 {ARM_T:g}", ARM_T, "new"), ("", 0.5, "gap"), ("고리 2", 2, "ring")], stack_title="작은 바퀴 축 옆모습"),
        dict(cap=f"받침판 홈 꼬치에 통 {SP_SHORT:g} mm, 큰 바퀴, 2 mm 고리를 차례로 끼워요. 큰 바퀴가 내려와 작은 바퀴 위에 얹혀요.",
             new=[bg, spl], old=[base, plate, sm, spx] + rings_p, sk_old=H_P + [H_S],
             arrows=[(SLOT_X + 52, yb_ + 14, SLOT_X + 52, yb_ - 4)],
             stack=[("판", PL_Z1 - PL_Z0, "old"), ("", 0.5, "gap"), (f"통 {SP_SHORT:g}", SP_SHORT, "new"), ("", 0.5, "gap"), (f"바퀴 {W:g}", W, "new"), (f"허브 {BOSS_T:g}", BOSS_T, "new"), ("", 0.5, "gap"), ("고리 2", 2, "ring")], stack_title="큰 바퀴 축 옆모습"),
        dict(cap=f"큰 바퀴 앞의 동그란 주머니 셋에 100원 동전을 {N_COIN}개씩 넣어요. 셋 모두 똑같이 넣어요.",
             new=[cn], old=[base, plate, sm, bg, spx, spl] + rings_p + tires, sk_old=H_P + [H_S],
             stack=[("바퀴", W, "old"), (f"바닥 {POCKET_FLOOR:g}", POCKET_FLOOR, "new"), (f"동전 {N_COIN}개", N_COIN * COIN_T, "ring"), ("", POCKET_DEPTH - N_COIN * COIN_T, "gap")], stack_title="동전 주머니 옆모습(가운데를 자른 모습)", rod=False),
        dict(cap=f"{HANDLE_LEN} mm 손잡이 꼬치를 작은 바퀴 팔 끝 구멍에 앞에서 꽂아요.",
             new=[hc], old=[base, plate, sm, bg, cn, spx, spl] + rings_p + tires, sk_old=H_P + [H_S],
             stack=[("바퀴+팔", Z_FRONT0 - Z0, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_Z0 + HANDLE_LEN - Z_FRONT0:g}", HANDLE_Z0 + HANDLE_LEN - Z_FRONT0, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 돌려요. 큰 바퀴가 반대로, 더 천천히 돌아요. 큰 바퀴를 살짝 들었다 놓으면 제 무게로 다시 내려앉아요.",
             old=[base, plate, sm, bg, cn, spx, spl, hc] + rings_p + tires, sk_old=H_P + [H_S],
             spin=[(XS, YS, RO1 + 5.5, 150, 220), (SLOT_X, yb_, RO2 + 5.5, 30, -40)],
             arrows=[(SLOT_X + 53, SLOT_LO, SLOT_X + 53, SLOT_HI)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품(동전 포함), 회색 = 이미 끼운 부품, 빨간 띠 = 고무줄, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1 자리
    names_ok = all(K.name_of(*K.hole(h)) == h for h in [H_S] + H_P)
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(큰 바퀴 축은 받침판 홈)", names_ok and abs(SLOT_X - XS) < 1e-9,
                      f"작은 바퀴 축은 {H_S}, 받침판을 거는 꼬치는 {H_P[0]}·{H_P[1]} 구멍이에요. "
                      f"큰 바퀴 축 홈은 작은 바퀴 축과 같은 세로 줄 위에 있고, 위아래로 {SLOT_HI - SLOT_LO:g} mm 움직여요"))
    # 2 지름 비·속도 비
    ratios = [(RB1 + d) / (RB2 + d) for d in (D_RANGE[0], TIRE_D, D_RANGE[1])]
    sim = []
    for th in (30.0, 90.0, 200.0):                           # 작은 바퀴가 th 도 돌 때 큰 바퀴 각 = th × (작은 접촉 반지름 ÷ 큰 접촉 반지름), 테두리 길이 같음
        arc1 = math.radians(th) * R1T
        sim.append(-(arc1 / R2T) / math.radians(th))
    ok_ratio = abs(R1T / R2T - 7.0 / 12.0) < 1e-9 and abs(R1T / R2T - MODEL_RATIO) < 1e-9 and max(abs(r - MODEL_RATIO) for r in ratios) / MODEL_RATIO < 0.01
    rows.append(K.row("속도 비 = 반지름 비 7 : 12, 방향 반대(3D 모델의 0.7 : 1.2 와 같음)", ok_ratio and all(abs(r + R1T / R2T) < 1e-9 for r in sim),
                      f"작은 바퀴 : 큰 바퀴 반지름 = {R1T:g} : {R2T:g}, 나눈 값 {R1T / R2T:.4f}(3D 모델 {MODEL_RATIO:.4f}). 큰 바퀴가 한 바퀴 돌 때 작은 바퀴는 {R2T / R1T:.3f} 바퀴 돌아요. "
                      f"고무줄 굵기 {D_RANGE[0]:g}~{D_RANGE[1]:g} mm 로 바뀌어도 비는 {min(ratios):.4f}~{max(ratios):.4f}(차이 1% 이내)"))
    # 3 타이어가 테 밖으로 나온 양
    pr = [protrusion(d) for d in D_RANGE]
    lip_gap = C_REST - RO1 - RO2
    lip_gap_min = (RB1 + D_RANGE[0] + RB2 + D_RANGE[0]) - SQUEEZE - RO1 - RO2
    rows.append(K.row("고무줄(타이어)이 테 밖으로 나온 양", min(pr) >= 0.4 and lip_gap_min >= 0.4 and abs(protrusion(TIRE_D) - 1.0) < 1e-9,
                      f"굵기 {TIRE_D:g} mm 면 테(지름 {2 * RO1:g} mm·{2 * RO2:g} mm) 밖으로 {protrusion(TIRE_D):g} mm, 굵기 {D_RANGE[0]:g}~{D_RANGE[1]:g} mm 면 {pr[0]:g}~{pr[1]:g} mm. "
                      f"맞닿을 때 두 테 날 사이 {lip_gap:.2f} mm(가장 가는 고무줄이면 {lip_gap_min:.2f} mm) 남아 테끼리 안 닿고 고무줄만 닿아요"))
    # 4 누르는 힘
    w_wheel_only = (slider_mass() - coins_g()) * G_ACC
    rows.append(K.row("큰 바퀴가 제 무게와 동전 무게로 눌러 줌(홈 마찰을 이김)", N_PRESS >= 0.6 and N_PRESS >= 1.5 * w_wheel_only and F_SLOT <= 0.25 * W_BIG,
                      f"큰 바퀴와 함께 오르내리는 것은 {slider_mass():.0f} g(동전 {coins_g():.0f} g 포함) = {W_BIG:.2f} N(N 은 힘의 단위 뉴턴, 바퀴만이면 {w_wheel_only:.2f} N), "
                      f"홈·고리가 붙잡는 미끄러짐 마찰 {F_SLOT:.3f} N(마찰이 큰 쪽으로 잡음). 그래서 누르는 힘은 {N_PRESS:.2f} N 이에요. "
                      f"두 고무줄이 {SQUEEZE:.2f} mm 눌려 쉬는 자리 중심 거리 {C_REST:.2f} mm(고무줄 안 눌릴 때 {R1T + R2T:g})"))
    # 5 헛돌지 않음
    rows.append(K.row("고무줄 접촉이 헛돌지 않음", FT_MAX >= 5.0 * FT_NEED,
                      f"큰 바퀴를 돌리는 데 드는 테두리 힘 {FT_NEED:.3f} N(꼬치 구멍의 미끄러짐 마찰 {MU_BORE}, 크게 잡음), 고무줄끼리 마찰 {MU_TIRE} 로 작게 잡아도 "
                      f"끌어 줄 수 있는 힘 {FT_MAX:.2f} N 이라서 {FT_MAX / FT_NEED:.0f}배 여유가 있어요. 이 힘이 모자라면 주머니에 동전을 더 넣어요"))
    # 고무줄이 홈에서 안 미끄러짐
    stretch_t = EA_BAND * BAND_STRETCH
    cap_g = stretch_t * (math.exp(MU_GROOVE * math.pi) - 1.0)    # 반 바퀴(180°)만 감겨 있어도 버티는 힘
    rows.append(K.row("고무줄이 홈에서 안 미끄러지고 안 빠짐", cap_g >= 5.0 * FT_NEED and GW >= max(D_RANGE) - 0.5 and DEPTH >= 2.0 and LIP >= 2.0,
                      f"걸 때 {BAND_STRETCH * 100:.0f}% 늘이면 당기는 힘이 약 {stretch_t:.1f} N 이고, 홈에서 {cap_g:.1f} N 까지 버텨요(필요 {FT_NEED:.3f} N). "
                      f"홈 깊이 {DEPTH:g} mm, 날 {LIP:g} mm, 입구 {GW + 2 * DEPTH:g} mm. 걸기 전 둘레 작은 {band_nat_len(RB1):.0f} mm·큰 {band_nat_len(RB2):.0f} mm"))
    # 6 받침판 홈 범위
    y_hi = YS + RB1 + D_RANGE[1] + RB2 + D_RANGE[1]
    y_lo = YS + RB1 + D_RANGE[0] + RB2 + D_RANGE[0] - 0.6
    y_lip = YS + RO1 + RO2
    m_lo, m_hi = y_lo - SLOT_LO, SLOT_HI - y_hi
    plate_top = PLATE["y1"] + PLATE_HW
    rows.append(K.row("접촉 자리가 받침판 홈 안(양쪽 여유)", m_lo >= 3.0 and m_hi >= 6.0 and SLOT_LO <= y_lip - 0.5,
                      f"고무줄 굵기 {D_RANGE[0]:g}~{D_RANGE[1]:g} mm 일 때 큰 바퀴 축은 홈 아래 끝에서 {m_lo:.1f} mm 위~홈 위 끝에서 {m_hi:.1f} mm 아래 사이에 와요(아래 여유 {m_lo:.1f} mm, 위 여유 {m_hi:.1f} mm). "
                      f"고무줄이 없으면 테끼리 닿는 자리도 홈 아래 끝보다 {y_lip - SLOT_LO:.1f} mm 위예요"))
    slot_wall = PLATE_HW - K.TURN_D / 2
    top_gap = (SLOT_LO - K.TURN_D / 2) - (PLATE["y0"] + K.FIT_D / 2)
    top_gap2 = (PLATE["y1"] - K.FIT_D / 2) - (SLOT_HI + K.TURN_D / 2)
    ring_ok = K.RING_OD > K.TURN_D + 2.0
    rows.append(K.row("받침판 홈과 뒤 고리", ring_ok and slot_wall >= 2.0 and min(top_gap, top_gap2) >= 2.0 and K.min_wall(plate_plan()) >= 2.0,
                      f"홈 폭 {K.TURN_D:g} mm(꼬치 {K.SKEWER_D:g} mm), 고리·통 바깥지름 {K.RING_OD:g} mm 가 홈보다 넓어 빠지지 않아요. 홈 옆 살 {slot_wall:.1f} mm, 홈 끝~걸이 구멍 {min(top_gap, top_gap2):.1f} mm, 판 평면 살 {K.min_wall(plate_plan()):.1f} mm"))
    # 7 앞뒤(z) 쌓기
    stack_s = [(0.0, SP_LONG), (Z0, Z1), (Z1, Z_FRONT0), Z_RING_F]
    stack_b = [Z_RING_B, (PL_Z0, PL_Z1), (SP_SHORT_Z0, SP_SHORT_Z1), (Z0, Z1), (Z1, Z1 + BOSS_T), Z_RING_F]
    s0 = state(YB_REST)
    zb = lambda k: (s0[k].bounding_box()[2], s0[k].bounding_box()[5])
    same_z = abs(zb("작은바퀴")[0] - zb("큰바퀴")[0]) < 1e-6 and abs((zb("작은타이어")[0] + zb("작은타이어")[1]) / 2 - ZC) < 1e-6 and abs((zb("큰타이어")[0] + zb("큰타이어")[1]) / 2 - ZC) < 1e-6
    ord_ok = same_z and all(b[0] >= a[1] - 1e-9 for a, b in zip(stack_b, stack_b[1:])) and all(b[0] >= a[1] - 1e-9 for a, b in zip(stack_s, stack_s[1:]))
    tip_s, tip_b = SK_BACK + SK_S_LEN, SLIDE_Z0 + SLIDE_LEN
    rows.append(K.row("앞뒤 쌓기(두 바퀴가 같은 면)·고리 앞 여유", ord_ok and Z_MOUNT_TIP <= Z0 - 0.4
                      and tip_s - Z_RING_F[1] >= 1.0 and tip_b - Z_RING_F[1] >= 1.0 and Z_MOUNT_RING[1] < Z_MOUNT_TIP and SP_SHORT_Z0 - PL_Z1 >= 0.3 and Z0 - SP_LONG >= 0.3,
                      f"뒤판 앞면에서 앞으로 잰 거리로, 두 바퀴 모두 {Z0:g}~{Z1:g} mm(고무줄이 앉는 면 {ZC:g} mm). 받침판 {PL_Z0:g}~{PL_Z1:g}, 걸이 꼬치 앞끝 {Z_MOUNT_TIP:g}(바퀴 뒷면보다 {Z0 - Z_MOUNT_TIP:.1f} mm 뒤), "
                      f"팔·앞 허브 {Z1:g}~{Z_FRONT0:g}, 앞 고리 {Z_RING_F[0]:g}~{Z_RING_F[1]:g}, 꼬치 앞끝 {tip_s:g}(작은 바퀴 축)·{tip_b:g}(큰 바퀴 축)라서 고리 앞으로 {tip_s - Z_RING_F[1]:.0f} mm·{tip_b - Z_RING_F[1]:.0f} mm 나와요"))
    gaps = {"긴 통과 바퀴": Z0 - SP_LONG, "짧은 통과 받침판": SP_SHORT_Z0 - PL_Z1, "짧은 통과 바퀴": Z0 - SP_SHORT_Z1, "앞 고리와 팔": Z_RING_F[0] - Z_FRONT0}
    rows.append(K.row("바퀴·통·고리 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    # 동전 주머니
    pc_ = pocket_centers()
    cx_sum, cy_sum = sum(c[0] for c in pc_), sum(c[1] for c in pc_)
    s_stack = N_COIN * COIN_T
    s3 = N_COIN_MAX * COIN_T
    rows.append(K.row("동전 주머니: 동전이 쏙 들어가고 안 쏟아지며, 셋이 균형", POCKET_IN * 2 - COIN_D >= 0.8 and POCKET_IN * 2 - COIN_D <= 1.4 and POCKET_DEPTH >= s3 + 0.4
                      and abs(cx_sum) < 1e-9 and abs(cy_sum) < 1e-9 and POCKET_R + POCKET_OUT <= RB2 - 2.0 and POCKET_R - POCKET_OUT >= BOSS_R + 4.0 and POCKET_WALL >= 2.0 and POCKET_FLOOR >= 2.0,
                      f"주머니 안지름 {2 * POCKET_IN:g} mm 에 동전 지름 {COIN_D:g} mm(여유 {2 * POCKET_IN - COIN_D:.1f}), 벽 높이 {POCKET_DEPTH:g} mm 에 동전 {N_COIN}개({s_stack:.2f}) 쌓음, {N_COIN_MAX}개({s3:.2f})까지 담김. "
                      f"주머니 {len(POCKET_DEG)}개를 {360 // len(POCKET_DEG)}° 씩 벌려 놓아 무게 중심이 바퀴 가운데에 와요(어긋남 {math.hypot(cx_sum, cy_sum):.3f} mm). 가장 먼 가장자리는 가운데에서 {POCKET_R + POCKET_OUT:.1f} mm 로 홈 바닥 반지름 {RB2:g} mm 안쪽이고, 앞 허브와 {POCKET_R - POCKET_OUT - BOSS_R:.1f} mm 떨어짐"))
    # 8 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    clear = YB_REST - RO2 - (YS + reach)
    arm_top = YS + ARM_L + PAD_R
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 바퀴보다 앞, 한 바퀴 돌아도 큰 바퀴·판에 안 닿음",
                      ARM_L >= 18 and Z1 <= Z_FRONT0 - ARM_T + 1e-9 and HANDLE_Z0 + HANDLE_LEN <= 60 and clear > 3.0 and arm_top <= YS + RO1 - 0.5,
                      f"축에서 {ARM_L:g} mm, 팔은 뒤판 앞면에서 앞으로 {Z1:g}~{Z_FRONT0:g} mm(바퀴보다 앞), 손잡이 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm(60 mm 이내), 손잡이 끝이 도는 원의 반지름 {reach:.1f} mm, "
                      f"큰 바퀴 가장자리까지 여유 {clear:.1f} mm, 팔 끝은 축에서 {arm_top - YS:.1f} mm 로 작은 바퀴 반지름 {RO1:g} mm 안쪽"))
    # 9 꼬치 길이·외팔
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·외팔 60 mm 이내(40 이하 권장)", lens_ok and max(tip_s, tip_b, HANDLE_Z0 + HANDLE_LEN) <= 60 and max(tip_s, tip_b) <= 40,
                      f"뒤판 앞면에서 앞으로 잰 꼬치 앞끝: 작은 바퀴 축 {SK_S_LEN} mm 는 {tip_s:g} mm, 큰 바퀴 축 {SLIDE_LEN} mm 는 {tip_b:g} mm, 걸이 꼬치 {MOUNT_LEN} mm 는 {Z_MOUNT_TIP:g} mm, 손잡이 {HANDLE_LEN} mm 는 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    # 10 살 두께
    pl1, pl2 = K.min_wall(wheel_face(RO1, WIN1, HUB1, SP1, arm=True)), K.min_wall(wheel_face(RO2, WIN2, HUB2, SP2, pockets=True))
    walls = dict(작은_테=RB1 - WIN1, 큰_테=RB2 - WIN2, 작은_허브=HUB1 - K.TURN_D / 2, 큰_허브=HUB2 - K.TURN_D / 2, 작은_바퀴살=SP1["w"], 큰_바퀴살=SP2["w"],
                 주머니_벽=POCKET_WALL, 주머니_바닥=POCKET_FLOOR, 홈_날=LIP, 팔_두께=ARM_T, 팔_끝둘레=PAD_R - K.FIT_D / 2, 팔_구멍옆=SP1["w"] / 2 - K.FIT_D / 2, 앞허브=BOSS_R - K.TURN_D / 2,
                 통=(K.RING_OD - K.RING_D) / 2, 받침판=PL_Z1 - PL_Z0, 받침판_구멍둘레=PLATE_HW - K.FIT_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(창·바퀴살·테·허브·팔·홈 날)", wmin >= K.MIN_WALL and (pl1 is None or pl1 >= 2.0) and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 바퀴 평면 구멍 사이 작은 바퀴 {pl1:.1f} mm·큰 바퀴 {pl2:.1f} mm" if pl1 is not None and pl2 is not None else f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')})"))
    # 11 무대 안
    rows.append(K.row("바퀴가 뒤판 안·바닥판 위", YS - R1T >= K.BASE_TOP + 3.0 and YB_REST + R2T <= K.BOARD_Y[1] - 3.0 and SLOT_X + R2T <= K.BOARD_X[1] - 5 and SLOT_X - R2T >= K.BOARD_X[0] + 5,
                      f"작은 바퀴 맨 아래가 바닥판 윗면에서 {YS - R1T - K.BASE_TOP:.1f} mm 위, 큰 바퀴 맨 위가 뒤판 위 끝에서 {K.BOARD_Y[1] - YB_REST - R2T:.1f} mm 아래, 가로로는 뒤판 안쪽"))
    # 12 입체 겹침(여러 자세)
    stat_skip = {frozenset(("뒤판", "바닥판"))}
    worst, where = 0.0, ""
    poses = []
    for yb in (YB_TAN, (YB_TAN + SLOT_HI) / 2, SLOT_HI):
        for ds in (0.0, 90.0, 180.0, 270.0):
            poses.append((yb, ds, -ds * R1T / R2T))
    for yb, ds, db in poses:
        s = state(yb, ds, db)
        names = list(s)
        bbs = {k: s[k].bounding_box() for k in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if frozenset((a, b)) in stat_skip or (a == "작은타이어" and b == "큰타이어"):
                    continue
                ba, bb_ = bbs[a], bbs[b]
                if any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                    continue
                v = vol(s[a] ^ s[b])
                if v > worst:
                    worst, where = v, f"({a}와 {b}, 큰 바퀴 높이 {yb:.1f} mm, 작은 바퀴 {ds:g}° 돌렸을 때)"
    rows.append(K.row(f"부품 겹침 0 ({len(poses)}가지 자세: 큰 바퀴 높이 세 곳과 작은 바퀴 네 각도에서, 꼬치·고리·손잡이·뒤판·고무줄 포함)", worst < 0.5,
                      f"가장 큰 겹침 {worst:.3f} mm³" + (f" {where}" if worst >= 0.001 else "")))
    # 두 고무줄이 맞닿는 곳(접점)이 같은 면·반지름
    tt = tire_solid(RB1).translate((XS, YS, ZC))
    tb = tire_solid(RB2).translate((SLOT_X, YB_TAN, ZC))
    gap_tire = abs(vol(tt ^ tb))
    s_c = state(YB_TAN, 0.0, 0.0)
    rows.append(K.row("고무줄 둘이 같은 높이(z)에서 한 점으로 맞닿음", gap_tire < 0.5 and abs((YB_TAN - YS) - (R1T + R2T)) < 1e-9,
                      f"맞닿는 자리는 뒤판 앞면에서 앞으로 {ZC:g} mm, 중심 사이 거리 {R1T + R2T:g} mm = {R1T:g} + {R2T:g}(안 눌렸을 때), 겹침 {gap_tire:.3f} mm³"))
    # 구멍·고리
    rows.append(K.row("구멍 크기·고리 개수", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and RINGS[2] == 5 and RINGS[4] == 0,
                      f"도는 구멍 지름 {K.TURN_D} mm, 꼭 끼는 구멍 지름 {K.FIT_D} mm, 꼬치 지름 {K.SKEWER_D} mm. 2 mm 고리 5개(걸이 꼬치 앞 2, 미끄럼 꼬치 뒤 1, 작은 바퀴 앞 1, 큰 바퀴 앞 1)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0)가 이 파일의 입체 좌표와 같아서 그대로 쓴다."""
    yb = YB_REST
    s = state(yb, 0.0, 0.0)

    def pc(kind, **kw):
        return dict(kind=kind, **kw)

    skw = lambda ln, at, key: pc("skewer", len=ln, at=at, solid=s[key])
    ring2 = lambda key: pc("ring", t=2, solid=s[key])
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 바퀴와 고무줄이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"받침판 준비: 판 뒷면에서 {SLIDE_LEN} mm 꼬치를 긴 홈에 끼우고 뒤끝 가까이에 2 mm 고리를 눌러 끼워요. {H_P[0]}·{H_P[1]} 의 {MOUNT_LEN} mm 꼬치에 판을 걸고 앞에서 2 mm 고리 2개로 눌러요.",
                 add=[skw(MOUNT_LEN, H_P[0], "걸이꼬치0"), skw(MOUNT_LEN, H_P[1], "걸이꼬치1"), pc("print", file="032-plate.stl", solid=s["받침판"]),
                      ring2("걸이고리0"), ring2("걸이고리1"), skw(SLIDE_LEN, "받침판 홈", "미끄럼꼬치"), ring2("뒤고리")]),
            dict(text=f"작은 바퀴 축: {H_S} 에 {SK_S_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 통 {SP_LONG:g} mm 를 뒤판 앞면까지 밀어 넣어요.",
                 add=[skw(SK_S_LEN, H_S, "작은꼬치"), pc("print", file="032-spacer-long.stl", solid=s["긴통"])]),
            dict(text="작은 바퀴에 고무줄을 홈 한가운데로 늘여 걸어요. 팔이 앞으로 오게 꼬치에 끼우고 앞에서 2 mm 고리로 막아요.",
                 add=[pc("print", file="032-wheel-small.stl", solid=s["작은바퀴"]), pc("buy", label=f"둥근 고무줄(굵기 3 mm, 둘레 약 {band_nat_len(RB1) / 10:.0f} cm)", solid=s["작은타이어"]), ring2("작은앞고리")]),
            dict(text=f"받침판 홈 꼬치에 통 {SP_SHORT:g} mm 를 끼워요. 큰 바퀴 홈에도 고무줄을 걸고 꼬치에 끼운 뒤 2 mm 고리로 막아요. 큰 바퀴가 내려와 작은 바퀴 위에 얹혀요.",
                 add=[pc("print", file="032-spacer-short.stl", solid=s["짧은통"]), pc("print", file="032-wheel-big.stl", solid=s["큰바퀴"]),
                      pc("buy", label=f"둥근 고무줄(굵기 3 mm, 둘레 약 {band_nat_len(RB2) / 10:.0f} cm)", solid=s["큰타이어"]), ring2("큰앞고리")]),
            dict(text=f"큰 바퀴 앞의 주머니 셋에 100원 동전을 {N_COIN}개씩 넣어요. 세 주머니에 똑같이 넣어요.",
                 add=[pc("buy", label=f"100원 동전 {len(POCKET_DEG) * N_COIN}개", solid=s["동전"])]),
            dict(text=f"{HANDLE_LEN} mm 손잡이 꼬치를 작은 바퀴 팔 끝 구멍에 앞에서 꽂아요. 뒤끝이 바퀴 뒷면보다 0.5 mm 앞에 오게 해요.",
                 add=[skw(HANDLE_LEN, "손잡이", "손잡이꼬치")]),
            dict(text="손잡이를 돌려요. 큰 바퀴가 반대로, 더 천천히 돌아요. 큰 바퀴를 살짝 들었다 놓으면 제 무게와 동전 무게로 다시 내려앉아 눌러 줘요.", add=[]),
        ])
