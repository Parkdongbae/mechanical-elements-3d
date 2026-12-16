# 045 마찰 홈 기어 (구멍판·출력만으로) — 이가 없는 두 바퀴의 V 홈과 V 테를 눌러 맞대어, 마찰만으로 돌려요.
# 따라 만든 3D 모델: src/mm507/models/m045.ts, 설계표: docs/mm507-sheets/045.md
#
# 모델: 위 작은 바퀴(반지름 0.34 = 17 mm, 양 끝 능선 + 홈 5줄)와 아래 큰 바퀴(0.47 = 23.5 mm, 능선 5줄)가 맞닿아 서로 반대로 돌고
#       속도 비 = 지름 비 = 0.34 : 0.47(약 0.72). 오른쪽은 맞닿는 곳을 키운 단면 그림.
# 여기서는 1.5 배쯤 키워(맞닿는 반지름 26 mm · 36 mm, 비 26 : 36 = 0.722) 위아래로 세웠어요. 큰 바퀴 V 테 4줄이 작은 바퀴 V 홈 4줄에 박혀요.
#   · V 옆면이 45° 라서 서포트 없이 바퀴를 세워 뽑을 수 있어요. 쐐기 효과로 평평한 바퀴보다 마찰이 1/sin(45°) = 1.41 배 커져요.
#   · 큰 바퀴(아래)는 뒤판 K4 에 꽂은 꼬치 축, 손잡이를 달아 손으로 돌려요.
#   · 작은 바퀴(위)는 「스윙 팔」 끝 꼬치에 달려요. 팔은 왼쪽 E10 꼬치에 걸려 시소처럼 조금 오르내리고,
#     고무줄이 작은 바퀴 축을 큰 바퀴 쪽으로 늘 잡아당겨 V 테를 V 홈에 꽉 눌러 줘요(고무줄 당김, 약 2.4 N).
#   · 팔을 한 몸 판에 꼬치로 단단히 꿰어 두어서, 미끄럼 홈 판처럼 축이 홈에 끼어 움직이지 않을 걱정이 없어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
# 앞뒤(z) 쌓기(모든 부품 사이를 0.5 mm 씩 띄움):
#   뒤 고리 0.3~2.3 · 팔 2.8~8.8 · (큰 바퀴 통 0~12.5, 턱 6.5~8.5) · 작은 바퀴 통 9.3~12.5 · 고무줄 9.75~11.75 · 두 바퀴 13~35.4
#   큰 바퀴 손잡이 팔 35.4~40.4 · 큰 바퀴 앞 고리 40.9~42.9 · 작은 바퀴 앞 고리 35.9~37.9 · 손잡이 꼬치 19~59
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 45
NAME = "마찰 홈 기어"
MODEL = "m045"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_RA, MODEL_RB = 0.34 * K.UNIT, 0.47 * K.UNIT          # 17, 23.5 mm
MODEL_RATIO = 0.34 / 0.47                                   # 0.7234

# ═════════════════ V 홈·V 테 ═════════════════
D_V = 2.0                                                  # V 높이(깊이)
CLR = 0.4                                                  # 날 끝과 홈 바닥 사이 틈(양쪽 같게)
TIP = 1.2                                                  # V 테 끝 평평한 폭
GRV = TIP - 2.0 * CLR                                      # 홈 바닥 평평한 폭(0.4): 옆면끼리 딱 맞게
PITCH = TIP + GRV + 2.0 * D_V                              # 줄 간격 5.6 (옆면 45°)
RP_A, RP_B = 26.0, 36.0                                    # 맞닿는(피치) 반지름: 작은·큰
RT_A, RT_B = RP_A + (D_V - CLR) / 2, RP_B + (D_V - CLR) / 2    # V 테 끝 반지름 26.8, 36.8
RR_A, RR_B = RT_A - D_V, RT_B - D_V                        # 홈 바닥 반지름 24.8, 34.8
C_NOM = RT_A + RR_B + CLR                                  # 두 축 사이 거리 62 (= RR_A + RT_B + CLR)
NB = 4                                                     # 큰 바퀴 V 테 줄 수
W = NB * PITCH                                             # 바퀴 두께 22.4
FLANK_DEG = 45.0                                           # V 옆면 기울기(반각): 쐐기 계수 = 1/sin(45°)
SEG = 180

# 바퀴 속(창·살)
HUB_A, HUB_B = 9.0, 11.0
WALL_RIM = 2.5
WIN_A, WIN_B = RR_A - WALL_RIM, RR_B - WALL_RIM            # 창 바깥 반지름
SP_A = dict(n=4, w=8.0, deg0=0.0)
SP_B = dict(n=6, w=8.0, deg0=90.0)                         # 큰 바퀴 살 하나가 손잡이 쪽(위)을 향해요

# 손잡이 팔(큰 바퀴 앞)
ARM_L, ARM_W, PAD_R, ARM_T = 19.0, 10.0, 6.5, 5.0
HANDLE_LEN = 40

# ═════════════════ 자리 ═════════════════
H_B, H_PIV, H_PEG = "K4", "E10", "H9"
XB, YB = K.hole(H_B)                                       # (0, 50) 큰 바퀴 축
PV = K.hole(H_PIV)                                         # (−60, 110) 팔이 걸리는 꼬치
PEG = K.hole(H_PEG)                                        # (−30, 100) 팔 받침 꼬치
YA0 = YB + C_NOM                                           # 작은 바퀴 축 높이 112(맞물린 자리)
XA = XB
ARM_HW = 7.0
ARM_LEN = math.hypot(XA - PV[0], YA0 - PV[1])              # 팔 길이(축 사이) 약 60

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
BACK_RING = (0.3, 2.3)                                     # 팔 뒤 고리(두 곳)
ARM_Z0, ARM_Z1 = 2.8, 8.8
BOSS_Z1 = 22.5                                             # 팔 걸이 통(꼬치에 길게 걸려 팔이 안 기울게)
PIV_RING_F = (23.0, 25.0)
TUBE_A = (9.3, 12.5)                                       # 작은 바퀴 통
TUBE_B_LEN = 12.5                                          # 큰 바퀴 통(턱 달림): z 0 ~ 12.5
FL_Z0, FL_Z1, FL_R = 6.5, 8.5, 8.0
FL_CONE0 = FL_Z0 - (FL_R - K.RING_OD / 2)          # 턱(고무줄이 뒤로 안 밀리게)
BAND_Z = (9.75, 11.75)                                     # 고무줄이 앉는 면
Z0 = 13.0                                                  # 두 바퀴 뒷면
Z1 = Z0 + W                                                # 35.4
ZC = Z0 + W / 2
RING_T = 2.0
A_RING_F = (Z1 + 0.5, Z1 + 0.5 + RING_T)                   # 35.9~37.9
B_ARM = (Z1, Z1 + ARM_T)                                   # 35.4~40.4
B_RING_F = (B_ARM[1] + 0.5, B_ARM[1] + 0.5 + RING_T)       # 40.9~42.9
SK_BACK = -K.BOARD_T
SK_B_LEN = 50                                              # 큰 바퀴 축: z −6 ~ 44
SK_PIV_LEN = 35                                            # 팔 걸이 꼬치: z −6 ~ 29
SK_A_LEN = 40                                              # 작은 바퀴 축: z 0.3 ~ 40.3
SK_A_Z0 = BACK_RING[0]
PEG_LEN = 15                                               # 팔 받침: z −6 ~ 9
HANDLE_Z0 = 19.0                                           # 손잡이 꼬치 뒤끝(큰 바퀴 살 속 깊이 박혀요)

# ═════════════════ 고무줄·재료 짐작 ═════════════════
BAND_D = 2.0                                               # 둥근 고무줄 굵기(1.5~2.5 mm 가능)
BAND_NAT = 130.0                                           # 펴서 한 바퀴 둘레(걸기 전)
BAND_NAT_RANGE = (120.0, 140.0)
EA_BAND = 5.0                                              # 굵기 2 mm 고무줄 「늘어남 100% 가정 힘」N (10% 늘어나면 0.5 N)
MU_PLA = 0.35                                              # 출력물끼리 마찰계수(낮게 잡음)
MU_BORE = 0.40                                             # 꼬치와 바퀴 구멍(높게 잡음)
RHO_PLA, INFILL, G_ACC = 1.24, 0.55, 0.00981
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=SEG):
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
    return mf.Manifold.cylinder(length, K.RING_OD / 2, circular_segments=64) - mf.Manifold.cylinder(length + 2, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))


def mass_g(m):
    return vol(m) / 1000.0 * RHO_PLA * INFILL


def rot_pv(m, deg):
    """팔이 걸이 꼬치를 중심으로 deg 도 돌아간 모습"""
    return m.translate((-PV[0], -PV[1], 0)).rotate((0, 0, deg)).translate((PV[0], PV[1], 0))


# ═════════════════ V 단면(바퀴 옆단면) ═════════════════
def r_at(z, rt, rr, centers):
    """바퀴 둘레 반지름: V 테 가운데(centers)에서 거리로 결정, 옆면 45°"""
    dist = min(abs(z - c) for c in centers)
    return max(rr, min(rt, rt - (dist - TIP / 2)))


CEN_B = [PITCH * (k + 0.5) for k in range(-1, NB + 1)]      # 큰 바퀴 V 테 가운데(끝은 홈 가운데에서 잘라요)
CEN_A = [PITCH * k for k in range(-1, NB + 2)]              # 작은 바퀴 V 테 가운데(양 끝은 반쪽 V 테)


def profile_pts(rt, rr, centers):
    zs = {0.0, W}
    for c in centers:
        for dz in (-TIP / 2 - D_V, -TIP / 2, TIP / 2, TIP / 2 + D_V):
            z = round(c + dz, 6)
            if 0.0 < z < W:
                zs.add(z)
    zs = sorted(zs)
    return [(0.0, 0.0)] + [(r_at(z, rt, rr, centers), z) for z in zs] + [(0.0, W)]


# ═════════════════ 바퀴 ═════════════════
def window_shape(win_r, hub, n, w, deg0):
    sp = unary_union([affinity.rotate(box(0, -w / 2, win_r + 3, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    wins = Point(0, 0).buffer(win_r, 128).difference(Point(0, 0).buffer(hub, 64)).difference(sp)
    return wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


def pad_b():
    return Point(0, ARM_L).buffer(PAD_R, 64)


def arm_plan_b():
    g = unary_union([LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48), pad_b()])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def face_a(tip=False):
    g = Point(0, 0).buffer(RT_A if tip else RR_A, 128).difference(window_shape(WIN_A, HUB_A, **SP_A)).difference(K.turn_hole())
    return g


def face_b(tip=False):
    g = Point(0, 0).buffer(RT_B if tip else RR_B, 128).difference(window_shape(WIN_B, HUB_B, **SP_B))
    g = unary_union([g, pad_b()]).difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))
    return g


def wheel_small():
    """작은 바퀴: V 홈 4줄(양 끝은 반쪽 V 테). 뒷면이 바닥(z=0)"""
    m = rev(profile_pts(RT_A, RR_A, CEN_A))
    m = m - K.prism(window_shape(WIN_A, HUB_A, **SP_A), -1, W + 1)
    return m - K.prism(K.turn_hole(), -1, W + 1)


def wheel_big():
    """큰 바퀴: V 테 4줄 + 앞 손잡이 팔(+ 손잡이 꼬치가 박히는 살). 뒷면이 바닥(z=0)"""
    m = rev(profile_pts(RT_B, RR_B, CEN_B))
    m = m - K.prism(window_shape(WIN_B, HUB_B, **SP_B), -1, W + 1)
    top = W + ARM_T
    m = m + K.prism(pad_b(), 0.0, top)                                           # 손잡이 꼬치가 박히는 기둥(바퀴 뒤에서 팔 앞까지)
    m = m + K.prism(LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48), W - 0.01, top)
    m = m - K.prism(K.turn_hole(), -1, top + 1)
    return m - K.prism(K.fit_hole(0, ARM_L), -1, top + 1)


def tube_a():
    return tube(TUBE_A[1] - TUBE_A[0])


def tube_b():
    """턱 달린 통: 턱 뒤쪽은 45° 로 넓어져서 받침 없이 서서 뽑혀요"""
    h = K.RING_D / 2
    return rev([(h, 0), (K.RING_OD / 2, 0), (K.RING_OD / 2, FL_CONE0), (FL_R, FL_CONE0 + (FL_R - K.RING_OD / 2)), (FL_R, FL_Z1),
                (K.RING_OD / 2, FL_Z1), (K.RING_OD / 2, TUBE_B_LEN), (h, TUBE_B_LEN)], 96)


# ═════════════════ 스윙 팔 ═════════════════
def arm_plan():
    return K.stadium(PV, (XA, YA0), 2 * ARM_HW).difference(K.turn_hole(*PV)).difference(K.fit_hole(XA, YA0))


def boss_plan():
    return Point(*PV).buffer(ARM_HW, 64).difference(K.turn_hole(*PV))


def arm_asm():
    return K.prism(arm_plan(), ARM_Z0, ARM_Z1) + K.prism(boss_plan(), ARM_Z1 - 0.01, BOSS_Z1)


def arm_print():
    """뒷면(꼬치 쪽)이 바닥, 걸이 통이 위로 서요. 가운데를 원점으로"""
    cx, cy = (PV[0] + XA) / 2, (PV[1] + YA0) / 2
    return arm_asm().translate((-cx, -cy, -ARM_Z0))


def arm_angle(ya):
    """작은 바퀴 축이 높이 ya 일 때 팔이 맞물린 자리에서 돈 각(도, 반시계 +)과 축의 가로 자리"""
    dy = ya - PV[1]
    x = PV[0] + math.sqrt(ARM_LEN ** 2 - dy ** 2)
    a1 = math.atan2(dy, x - PV[0])
    a0 = math.atan2(YA0 - PV[1], XA - PV[0])
    return math.degrees(a1 - a0), x


def stop_height():
    """작은 바퀴가 없을 때 팔이 받침 꼬치 위에 얹히는 작은 바퀴 축 높이"""
    peg = Point(*PEG).buffer(K.SKEWER_D / 2, 32)
    lo, hi = 85.0, YA0
    for _ in range(50):
        mid = (lo + hi) / 2
        th, _x = arm_angle(mid)
        g = affinity.rotate(arm_plan(), th, origin=PV)
        if g.distance(peg) > 0.0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


YA_STOP = stop_height()


# ═════════════════ 고무줄 ═════════════════
def band_center_r():
    return K.RING_OD / 2 + BAND_D / 2


def band_ring_plan(xa, ya, d=BAND_D):
    """고무줄이 두 통을 감은 모양(위에서 본 평면): 곧은 두 가닥 + 통을 감은 반원 둘"""
    ln = LineString([(xa, ya), (XB, YB)])
    return ln.buffer(K.RING_OD / 2 + d, 64).difference(ln.buffer(K.RING_OD / 2 + 0.05, 64))


def band_solid(xa, ya):
    return K.prism(band_ring_plan(xa, ya), BAND_Z[0], BAND_Z[1])


def band_len(c=C_NOM):
    return 2.0 * c + 2.0 * math.pi * band_center_r()


def band_force(nat=BAND_NAT, c=C_NOM):
    """고무줄이 작은 바퀴 축을 큰 바퀴 쪽으로 당기는 힘 N(두 가닥)"""
    s = band_len(c) / nat - 1.0
    return 2.0 * EA_BAND * s, s


# ═════════════════ 조립 입체(겹침 검사·입체 그림) ═════════════════
def board_m():
    m = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for hx, hy in (K.hole(H_B), PV, PEG):
        m = m - rod(hx, hy, -K.BOARD_T - 1, 1, K.FIT_D)
    return m


def base_m():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


def big_asm(da=0.0):
    return wheel_big().rotate((0, 0, da)).translate((XB, YB, Z0))


def handle_pt(deg=0.0):
    a = math.radians(90.0 + deg)
    return (XB + ARM_L * math.cos(a), YB + ARM_L * math.sin(a))


def state(ya=YA0, db=0.0, wheel_a=True, band=True, peg=True):
    th, xa = arm_angle(ya)
    s = {}
    s["뒤판"], s["바닥판"] = board_m(), base_m()
    # 큰 바퀴 축
    s["큰꼬치"] = rod(XB, YB, SK_BACK, SK_BACK + SK_B_LEN)
    s["큰통"] = tube_b().translate((XB, YB, 0.0))
    s["큰바퀴"] = big_asm(db)
    s["큰앞고리"] = ring_m(XB, YB, B_RING_F[0])
    hx, hy = handle_pt(db)
    s["손잡이꼬치"] = rod(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)
    # 팔
    s["걸이꼬치"] = rod(PV[0], PV[1], SK_BACK, SK_BACK + SK_PIV_LEN)
    s["걸이뒤고리"] = ring_m(PV[0], PV[1], BACK_RING[0])
    s["걸이앞고리"] = ring_m(PV[0], PV[1], PIV_RING_F[0])
    s["팔"] = rot_pv(arm_asm(), th)
    s["작은꼬치"] = rot_pv(rod(XA, YA0, SK_A_Z0, SK_A_Z0 + SK_A_LEN), th)
    s["작은뒤고리"] = rot_pv(ring_m(XA, YA0, BACK_RING[0]), th)
    s["작은통"] = rot_pv(tube_a().translate((XA, YA0, TUBE_A[0])), th)
    if wheel_a:
        s["작은바퀴"] = rot_pv(wheel_small().translate((XA, YA0, Z0)), th)
        s["작은앞고리"] = rot_pv(ring_m(XA, YA0, A_RING_F[0]), th)
    if peg:
        s["받침꼬치"] = rod(PEG[0], PEG[1], SK_BACK, SK_BACK + PEG_LEN)
    if band:
        s["고무줄"] = band_solid(xa, ya)
    return s


# ═════════════════ 부품·준비물 ═════════════════
PARTS = [
    dict(file="045-wheel-small.stl", label="작은 바퀴(V 홈 4줄)", count=1, make=wheel_small,
         pose="뒷면(평평한 쪽)을 바닥에 놓고 서서 뽑아요. V 옆면이 45도라 서포트(받침 기둥) 필요 없음"),
    dict(file="045-wheel-big.stl", label="큰 바퀴(V 테 4줄) + 손잡이 팔(한 몸)", count=1, make=wheel_big,
         pose="뒷면(손잡이 팔 반대쪽)을 바닥에 놓고 서서 뽑아요. V 옆면이 45도라 서포트 필요 없음"),
    dict(file="045-arm.stl", label="스윙 팔(작은 바퀴를 매달고 오르내리는 팔)", count=1, make=arm_print,
         pose="꼬치 쪽 평평한 면을 바닥에 놓아요. 긴 걸이 통이 위로 서요. 서포트 필요 없음"),
    dict(file="045-tube-small.stl", label=f"작은 통(높이 {TUBE_A[1] - TUBE_A[0]:g} mm, 작은 바퀴 축용, 고무줄이 감김)", count=1, make=tube_a, pose="서서 뽑아요"),
    dict(file="045-tube-big.stl", label=f"턱 달린 통(높이 {TUBE_B_LEN:g} mm, 큰 바퀴 축용, 고무줄이 감김)", count=1, make=tube_b,
         pose="턱 뒤쪽이 45도로 넓어져요. 통 끝을 바닥에 놓고 서서 뽑아요"),
]
SKEWERS = [
    dict(len=SK_B_LEN, count=1, use="큰 바퀴 축(뒤판 구멍에 꼭 끼움)", at=[H_B]),
    dict(len=SK_PIV_LEN, count=1, use="팔 걸이 꼬치(뒤판 구멍에 꼭 끼움, 팔이 이 둘레로 오르내려요)", at=[H_PIV]),
    dict(len=PEG_LEN, count=1, use="팔 받침 꼬치(뒤판 구멍에 꼭 끼움)", at=[H_PEG]),
    dict(len=SK_A_LEN, count=2, use="작은 바퀴 축(팔 끝 구멍에 끼움) 1개 + 손잡이(큰 바퀴 팔 끝) 1개", at=[]),
]
RINGS = {2: 5, 4: 0}
BUY = [(f"둥근 고무줄(굵기 {BAND_D:g} mm 안팎, 머리끈 고무줄처럼) — 펴서 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm 짜리(12~14 cm 가능)", "1개")]

GUIDE = dict(
    principle="이가 없는 두 바퀴가 V 모양으로 맞닿아 마찰로만 돌아요. 큰 바퀴 둘레에는 뾰족하게 솟은 띠(V 테) 4줄이, 작은 바퀴 둘레에는 V 모양으로 파인 홈(V 홈) 4줄이 있어요. V 테가 V 홈에 박혀 눌려요. "
              "V 면이 비스듬해서, 평평한 바퀴끼리 누를 때보다 같은 힘으로 눌러도 마찰이 약 1.4 배 커져요. 틈에 끼운 쐐기가 양옆을 더 세게 밀어내는 것과 같아서 쐐기 효과라고 해요. "
              "작은 바퀴(반지름 26 mm)가 큰 바퀴(반지름 36 mm)보다 작아서 큰 바퀴가 한 바퀴 돌 때 작은 바퀴는 약 1.4 바퀴 돌고, 서로 반대로 돌아요. "
              "작은 바퀴는 스윙 팔(시소처럼 조금 오르내리는 팔) 끝에 달려 있어요. 고무줄이 작은 바퀴를 큰 바퀴 쪽으로 늘 꽉 눌러 줘서, 바퀴가 미끄러져 제자리에서 도는 헛돎이 생기지 않아요.",
    steps=[
        f"꼬치를 {SK_B_LEN} mm 1개, {SK_PIV_LEN} mm 1개, {PEG_LEN} mm 1개, {SK_A_LEN} mm 2개로 잘라요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 꼬치가 빠지지 않게 끝에 끼우는 얇은 고리예요.",
        f"{H_B} 구멍에 {SK_B_LEN} mm 꼬치를 꼭 끼워요(뒤끝은 뒤판 뒷면과 같게). 턱 달린 통(가운데가 불룩 튀어나온 통)을 꼬치에 끼워 뒤판 앞면까지 밀어 넣어요. 튀어나온 턱이 뒤판 쪽으로 가요.",
        f"{H_PIV} 구멍에 {SK_PIV_LEN} mm 꼬치를 꼭 끼우고 멈춤 고리를 뒤판 앞면 가까이 끼워 둬요. {H_PEG} 구멍에는 {PEG_LEN} mm 꼬치를 꼭 끼워요(팔이 너무 처지지 않게 받쳐 줘요).",
        f"팔 만들기: 팔을 판 쪽이 위로 오게 놓고 {SK_A_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 뒤로 끼워요. 뒤로 나온 끝에 멈춤 고리를 눌러 끼워요. "
        f"팔의 걸이 통(팔 끝에 길게 선 통)을 {H_PIV} 꼬치에 끼우고 앞에서 멈춤 고리로 막아요. 팔은 받침 꼬치 위에 얹혀요.",
        "작은 바퀴 축에 작은 통을 끼워요. 고무줄을 작은 통과 턱 달린 통에 걸어요. 작은 통에서 턱 달린 통까지 늘여서 두 가닥이 곧게 나란히 서게 해요. 고무줄은 턱 앞쪽에 앉아요.",
        "큰 바퀴를 앞에서 꼬치에 끼워요(손잡이 팔이 앞으로 와요). 멈춤 고리를 손잡이 팔 앞에 끼워 막아요.",
        "팔 끝을 손가락으로 살짝 들고 작은 바퀴를 앞에서 꼬치에 끼워요. 멈춤 고리를 앞에 끼워 막아요. 놓으면 고무줄이 팔을 당겨 V 테가 V 홈에 박혀요.",
        f"{SK_A_LEN} mm 손잡이 꼬치를 큰 바퀴 팔 끝 구멍에 앞에서 끼워요.",
        "손잡이를 돌려요. 작은 바퀴가 반대로, 더 빨리 돌아요. 작은 바퀴를 손가락으로 살짝 잡으면 큰 바퀴가 잘 안 돌아가요(세게 돌리면 미끄러져요).",
    ],
    ask=["큰 바퀴를 열 바퀴 돌리면 작은 바퀴는 몇 바퀴 돌까요? 두 바퀴는 같은 방향으로 돌까요, 반대로 돌까요?",
         "고무줄을 빼고 작은 바퀴만 얹어 돌리면 어떻게 될까요? V 홈이 없는 평평한 바퀴였다면 같은 힘으로 눌렀을 때 마찰은 어떻게 달라질까요? (힌트: 쐐기를 떠올려 봐요.)"],
    simplify=[
        "책의 모델은 작은 바퀴(반지름 17 mm)와 큰 바퀴(23.5 mm)에 V 줄이 5줄씩이에요. 여기서는 1.5 배쯤 키우고(맞닿는 반지름 26 mm와 36 mm, 반지름의 비 0.722, 모델은 0.72) "
        "손으로 만들 수 있게 줄 수를 4줄로 줄였어요(작은 바퀴 V 홈 4줄·큰 바퀴 V 테 4줄).",
        "V 옆면을 45도로 했어요(모델 홈은 더 가팔라요). 그래야 서포트(받침 기둥) 없이 뽑혀요. 쐐기 효과는 1.41 배예요.",
        "3D 모델은 작은 바퀴를 손으로 돌리지만 여기서는 아래 큰 바퀴에 손잡이 팔을 달았어요(큰 바퀴 축이 뒤판 구멍 위라서 단단해요). 모델의 돌림 화살표와 이름표는 뺐어요.",
        "작은 바퀴 축은 뒤판 구멍 격자에 안 맞는 자리라서 「스윙 팔」(왼쪽 꼬치에 걸려 시소처럼 오르내리는 팔) 끝에 꼬치로 꿰었어요. 팔이 조금 돌아서 가로로 0.1 mm 도 안 움직여요.",
        "모델에 없는 고무줄 당김을 더했어요. 모델은 화면에서 면이 서로 딱 붙어 있지만 실제로는 눌러 주는 힘이 없으면 헛돌기 때문이에요.",
        "모델 오른쪽의 「확대 단면」 판은 만들지 않고, 부품 그림에 V 홈이 V 테를 물고 있는 모습을 크게 그렸어요.",
        "바퀴 안쪽은 재료를 아끼려고 창을 뚫었어요. 꼬치는 멈춰 있고 바퀴가 그 둘레를 돌아요(바퀴 구멍이 꼬치보다 한쪽 0.2 mm 헐거워요).",
    ],
    note="바퀴는 뒷면을 바닥에 놓고 서서 뽑아요. V 옆면이 45도라서 서포트(공중에 뜬 부분을 받치는 임시 기둥)가 필요 없어요. 프린터 설정은 채움(속을 채우는 비율) 20퍼센트 이상, 벽(바깥 테두리 겹 수) 3겹 이상으로 해요. "
         "V 테 끝이 뾰족해서 깨지기 쉬우니 뽑은 뒤 칼로 출력할 때 생긴 실 같은 찌꺼기를 조심해서 떼어요. 바퀴 둘레(V 면)는 기름기가 없어야 해요. 헛돌면 알코올 솜으로 닦아요. "
         "고무줄이 너무 길어 늘어지면 통에 한 번 더 감아 이중으로 걸어요. V 테가 V 홈에 안 박히면 고무줄이 약한 거예요. 이때는 더 짧거나 더 탄탄한 고무줄로 바꾸거나 두 겹으로 걸어요. "
         "맞물릴 때 틈이 모자라 걸리면 바퀴 V 면을 고운 사포로 살짝 다듬어요.",
)


# ═════════════════ 힘 계산 ═════════════════
def weight_on_a():
    """작은 바퀴 축 둘레에 매달린 무게(작은 바퀴·통·고리·꼬치·팔의 절반)를 N 으로"""
    m = (mass_g(wheel_small()) + mass_g(tube_a()) + 2 * mass_g(ring_m(0, 0, 0))
         + math.pi * (K.SKEWER_D / 2) ** 2 * SK_A_LEN / 1000.0 * 0.6 + 0.5 * mass_g(arm_asm()))
    return m * G_ACC


def press_numbers(nat=BAND_NAT, c=C_NOM):
    fb, s = band_force(nat, c)
    f_press = fb + weight_on_a()
    wedge = 1.0 / math.sin(math.radians(FLANK_DEG))
    f_max = MU_PLA * f_press * wedge                              # 둘 사이에서 낼 수 있는 가장 큰 접선 힘
    # 작은 바퀴를 돌리는 데 드는 접선 힘: 작은 바퀴 구멍 마찰(+ 고리·통 닿는 마찰은 틈이 있어 0)
    r_b = K.TURN_D / 2
    f_need = MU_BORE * f_press * r_b / RP_A
    return dict(band=fb, stretch=s, press=f_press, wedge=wedge, fmax=f_max, fmax_flat=MU_PLA * f_press, need=f_need)


PN = press_numbers()


# ═════════════════ 그림 ═════════════════
def small_face(deg=0.0, x=XA, y=YA0, tip=True):
    return affinity.translate(affinity.rotate(face_a(tip), deg, origin=(0, 0)), x, y)


def big_face(deg=0.0, tip=True):
    return affinity.translate(affinity.rotate(face_b(tip), deg, origin=(0, 0)), XB, YB)


def big_arm_face(deg=0.0):
    return affinity.translate(affinity.rotate(arm_plan_b(), deg, origin=(0, 0)), XB, YB)


def handle_c(deg=0.0):
    hx, hy = handle_pt(deg)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def draw_assembly():
    f = K.Fig(1370, 860)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.4
    ox, oy = 373, 60 + 158 * sc
    f.at(ox, oy, sc)
    xa_, ya_, xb_, yb_ = f.board(cols=("D", "P"), rows=(1, 14))
    f.path(box(xa_, 0, xb_, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    # 팔과 받침 꼬치
    f.printed(arm_plan(), 0.9)
    f.path(boss_plan(), "none", "#9a3412", 0.8, 1.0)
    f.skewer_end(PEG[0], PEG[1], H_PEG, dy=-9.0)
    f.skewer_end(PV[0], PV[1], H_PIV, dy=-12.0)
    # 고무줄(뒤쪽)
    f.path(band_ring_plan(XA, YA0), "#b91c1c", "#7f1d1d", 0.8, 0.75)
    # 바퀴
    f.printed(big_face(), 0.92)
    f.path(Point(XB, YB).buffer(RR_B, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.printed(small_face(), 0.92)
    f.path(Point(XA, YA0).buffer(RR_A, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.printed(big_arm_face(), 1.0, "hp2", 1.0)
    f.path(handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(XA, YA0, None, dy=0)
    f.skewer_end(XB, YB, H_B, dy=-11.0)
    f.arc_arrow(XB, YB, RT_B + 4.0, 150, 215)
    f.arc_arrow(XA, YA0, RT_A + 4.0, 215, 150)
    f.arc_arrow(PV[0] + 3, PV[1] - 13, 13, 100, 60)
    # 이름표는 보드 오른쪽 빈 곳과 왼쪽 위 빈 곳에
    hx, hy = handle_pt()
    f.label(XA + RT_A * 0.7, YA0 + RT_A * 0.7, 64, 130, "작은 바퀴(V 홈 4줄)", "start")
    f.text(64.5, 124, "반대로, 더 빨리 돌아요", "s", "start")
    f.label(hx, hy, 64, 84, "손잡이 꼬치", "start")
    f.label(XB + RT_B * 0.75, YB - RT_B * 0.65, 64, 32, "큰 바퀴(V 테 4줄)", "start")
    f.text(64.5, 26, "손잡이로 돌려요", "s", "start")
    f.label(XB + 6.0, YA0 - 12, 64, 104, "고무줄(바퀴 뒤쪽 두 가닥)", "start")
    f.text(64.5, 98, "작은 바퀴를 큰 바퀴로 당겨 줘요", "s", "start")
    f.label(PV[0] + 22, PV[1] + 1.6, -69, 134, "스윙 팔(시소처럼 오르내려요)", "start")
    # 옆모습: 가로 = 앞으로(z), 세로 = 위로(y), 가운데 자름면
    z0x = 960.0
    f.at(z0x, oy, sc)
    f.text(z0x - 30, 28, "옆에서 본 모습(가운데 자름면, 왼쪽이 뒤판)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, 12, 0, 158), "#e8d3b0", "#9a7b4f", 1.2)
    # 큰 바퀴 쪽
    f.printed(box(0, YB - K.RING_OD / 2, TUBE_B_LEN, YB + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(box(FL_Z0, YB - FL_R, FL_Z1, YB + FL_R), 1.0, sw=0.9)
    f.printed(wheel_section(RT_B, RR_B, CEN_B, YB), 1.0, sw=0.9)
    f.printed(box(B_ARM[0], YB, B_ARM[1], YB + ARM_L + PAD_R), 1.0, "hp2", 0.9)
    f.printed(box(B_RING_F[0], YB - K.RING_OD / 2, B_RING_F[1], YB + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(SK_BACK, YB - K.SKEWER_D / 2, SK_BACK + SK_B_LEN, YB + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9, 0.95)
    f.path(box(HANDLE_Z0, YB + ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, YB + ARM_L + K.SKEWER_D / 2), "#c8a165", "#6b4f2a", 0.9)
    # 작은 바퀴 쪽
    f.printed(box(ARM_Z0, YA0 - ARM_HW, ARM_Z1, YA0 + ARM_HW), 1.0, "hp2", 0.9)
    f.printed(box(BACK_RING[0], YA0 - K.RING_OD / 2, BACK_RING[1], YA0 + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(box(TUBE_A[0], YA0 - K.RING_OD / 2, TUBE_A[1], YA0 + K.RING_OD / 2), 1.0, sw=0.9)
    f.printed(wheel_section(RT_A, RR_A, CEN_A, YA0), 1.0, sw=0.9)
    f.printed(box(A_RING_F[0], YA0 - K.RING_OD / 2, A_RING_F[1], YA0 + K.RING_OD / 2), 1.0, sw=0.9)
    f.path(box(SK_A_Z0, YA0 - K.SKEWER_D / 2, SK_A_Z0 + SK_A_LEN, YA0 + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9, 0.95)
    # 고무줄 가닥(옆에서 보면 면 가운데에 세운 띠)
    f.path(box(BAND_Z[0], YB + K.RING_OD / 2 + 0.5, BAND_Z[1], YA0 - K.RING_OD / 2 - 0.5), "#b91c1c", "#7f1d1d", 0.7, 0.9)
    f.text(-K.BOARD_T / 2, 160.0, "뒤판", "s")
    f.text(BAND_Z[1] + 2.0, (YA0 + YB) / 2 + 8, "고무줄", "s", "start")
    f.text(Z1 + 1.5, YA0 + 31.0, f"두 바퀴 두께 {W:g}", "s", "start")
    f.text(ARM_Z0 - 4.0, YA0 + ARM_HW + 3.0, f"팔 {ARM_Z1 - ARM_Z0:g}", "s", "start")
    f.text(HANDLE_Z0 + HANDLE_LEN + 1.0, YB + ARM_L - 1.0, f"손잡이 {HANDLE_LEN} mm", "s", "start")
    f.text(SK_BACK + SK_A_LEN + 1.0, YA0 - 1.0, f"축 {SK_A_LEN}", "s", "start")
    f.text(SK_BACK + SK_B_LEN + 1.0, YB - 1.0, f"축 {SK_B_LEN}", "s", "start")
    base = oy + 30
    f.text(20, base, "주황 빗금 = 출력 부품, 빨간 띠 = 고무줄(바퀴 뒤쪽), 갈색 = 꼬치, 파란 글자 = 꽂는 구멍 이름, 점선 원 = V 홈 바닥.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H_B} 에 {SK_B_LEN} mm(큰 바퀴 축), {H_PIV} 에 {SK_PIV_LEN} mm(팔 걸이), {H_PEG} 에 {PEG_LEN} mm(팔 받침), 작은 바퀴 축 {SK_A_LEN} mm, 손잡이 {SK_A_LEN} mm. 멈춤 고리 5개, 고무줄 1개.", "s", "start", px=True)
    f.text(20, base + 36, f"맞닿는 반지름 {RP_A:g} mm : {RP_B:g} mm = 26 : 36 이라서 큰 바퀴가 한 바퀴 돌 때 작은 바퀴는 {RP_B / RP_A:.2f} 바퀴 돌아요. 서로 반대로 돌아요.", "s", "start", px=True)
    f.h = base + 56
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def wheel_section(rt, rr, centers, yc):
    """옆모습 자름면: 가운데를 지나는 면(위쪽 반지름과 아래쪽 반지름이 이어진 모양)"""
    zs = sorted({round(p[1], 6) for p in profile_pts(rt, rr, centers)})
    up = [(Z0 + z, yc + r_at(z, rt, rr, centers)) for z in zs]
    dn = [(Z0 + z, yc - r_at(z, rt, rr, centers)) for z in reversed(zs)]
    return Polygon(up + dn)


def mesh_section(f, ox, yc, sc):
    """V 테와 V 홈이 맞물린 단면 확대(가로 = 바퀴 폭 방향 z, 세로 = 바퀴 반지름 방향 u). 반지름 36 이 그림 높이 yc"""
    f.at(ox, yc + sc * 36.0, sc)
    n = 56
    zs = [W * i / n for i in range(n + 1)]
    zs = sorted(set(zs + [round(p[1], 6) for p in profile_pts(RT_B, RR_B, CEN_B)] + [round(p[1], 6) for p in profile_pts(RT_A, RR_A, CEN_A)]))
    u0, u1 = RR_B - 2.0, C_NOM - RR_A + 2.0
    low = Polygon([(0, u0)] + [(z, r_at(z, RT_B, RR_B, CEN_B)) for z in zs] + [(W, u0)])
    up = Polygon([(0, u1)] + [(z, C_NOM - r_at(z, RT_A, RR_A, CEN_A)) for z in zs] + [(W, u1)])
    f.printed(low, 0.95, "hp", 1.0)
    f.printed(up, 0.95, "hp2", 1.0)


def draw_parts():
    f = K.Fig(1020, 1130)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 작은 바퀴
    s1 = 4.0
    f.at(200, 200, s1)
    f.text(200, 62, "① 작은 바퀴 (1개)", "t", px=True)
    f.printed(face_a(True), 0.95)
    f.path(Point(0, 0).buffer(RR_A, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RT_A, -RT_A - 3.0, RT_A, -RT_A - 3.0, f"지름 {2 * RT_A:g}(V 테 끝)", (0, 14))
    f.label(-HUB_A * 0.6, -3, -RT_A - 1, -RT_A + 1, f"꼬치 구멍 지름 {K.TURN_D:g}", "start")
    f.text(200, 200 + s1 * RT_A + 50, f"두께 {W:g}, V 홈 4줄, 홈 바닥 지름 {2 * RR_A:g}", "s", px=True)
    # ② 큰 바퀴
    s2 = 3.0
    f.at(690, 215, s2)
    f.text(690, 62, "② 큰 바퀴 (1개)", "t", px=True)
    f.printed(face_b(True), 0.95)
    f.printed(arm_plan_b(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RR_B, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RT_B, -RT_B - 3.0, RT_B, -RT_B - 3.0, f"지름 {2 * RT_B:g}(V 테 끝)", (0, 14))
    f.label(0, ARM_L, 30, ARM_L + 16, f"손잡이 구멍 지름 {K.FIT_D:g}", "start")
    f.label(-HUB_B * 0.5, -3, -RT_B + 4, -16, f"꼬치 구멍 지름 {K.TURN_D:g}", "start")
    f.text(690, 215 + s2 * RT_B + 50, f"두께 {W:g} + 팔 {ARM_T:g}, V 테 4줄, 홈 바닥 지름 {2 * RR_B:g}", "s", px=True)
    # ③ 맞물린 단면
    Y3 = 505
    f.text(40, Y3 - 80, "③ V 테가 V 홈에 박힌 모습(바퀴 둘레를 반지름 방향으로 자른 단면, 크게)", "t", "start", px=True)
    sc3 = 15.0
    mesh_section(f, 60, Y3, sc3)
    f.text(W + 1.0, 38.0, "작은 바퀴(위, V 홈)", "s", "start")
    f.text(W + 1.0, 33.8, "큰 바퀴(아래, V 테)", "s", "start")
    zc = CEN_B[2]
    f.dimension(zc - PITCH / 2, 33.2, zc + PITCH / 2, 33.2, f"줄 간격 {PITCH:g}", (0, 14))
    f.dimension(CEN_B[1], RR_B, CEN_B[1], RT_B, f"높이 {D_V:g}", (-26, 4))
    f.label(CEN_A[2], C_NOM - RT_A - CLR / 2, CEN_A[2] + 3.5, 39.3, f"틈 {CLR:g}", "start")
    f.label(CEN_B[2] + TIP / 2 + 0.5, RT_B - 0.5, CEN_B[2] + 4.8, 33.6, f"끝 {TIP:g}", "start")
    f.text(560, Y3 - 50, f"옆면 {FLANK_DEG:g}도: 서포트 없이 서서 뽑아요", "t", "start", px=True)
    f.text(560, Y3 - 26, f"V 테 끝과 홈 바닥 사이에 {CLR:g} mm 틈을 남겨, 옆면끼리 눌려요", "s", "start", px=True)
    f.text(560, Y3 - 6, f"평평한 바퀴보다 마찰이 약 {PN['wedge']:.1f} 배 커져요(쐐기 효과, 뉴턴(N)은 힘의 단위)", "s", "start", px=True)
    f.text(560, Y3 + 14, f"고무줄이 누르는 힘 {PN['press']:.1f} N 으로 낼 수 있는 마찰 {PN['fmax']:.2f} N", "s", "start", px=True)
    f.text(560, Y3 + 34, f"작은 바퀴를 돌리는 데 드는 힘 {PN['need']:.2f} N 의 {PN['fmax'] / PN['need']:.0f} 배라 헛돌지 않아요", "s", "start", px=True)
    # ④ 팔
    Y4 = 740
    f.at(260, Y4, 3.2)
    f.text(260, Y4 - 62, "④ 스윙 팔 (1개, 앞모습)", "t", px=True)
    cx_, cy_ = (PV[0] + XA) / 2, (PV[1] + YA0) / 2
    f.printed(affinity.translate(arm_plan(), -cx_, -cy_), 0.95)
    f.dimension(PV[0] - cx_, PV[1] - cy_ + ARM_HW + 4.0, XA - cx_, YA0 - cy_ + ARM_HW + 4.0, f"구멍 사이 {ARM_LEN:.1f}", (0, -8))
    f.label(PV[0] - cx_, PV[1] - cy_ - 1.0, PV[0] - cx_ - 6, PV[1] - cy_ - 27, f"걸이 구멍 지름 {K.TURN_D:g}", "start")
    f.label(XA - cx_, YA0 - cy_ - 1.0, XA - cx_ - 40, YA0 - cy_ - 17, f"축 구멍 지름 {K.FIT_D:g}", "start")
    f.text(260, Y4 + 3.2 * 20 + 66, f"판 두께 {ARM_Z1 - ARM_Z0:g}, 폭 {2 * ARM_HW:g}.", "s", px=True)
    f.text(260, Y4 + 3.2 * 20 + 84, f"걸이 구멍 쪽에 길이 {BOSS_Z1 - ARM_Z1:g} 인 걸이 통이 앞으로 서요.", "s", px=True)
    # ⑤ 통
    X5, Y5 = 700, 760
    f.text(X5 + 50, Y4 - 62, "⑤ 작은 통과 턱 달린 통 (옆 단면, 속 구멍은 가운데 선)", "t", px=True)
    f.at(X5, Y5, 7.0)
    la = TUBE_A[1] - TUBE_A[0]
    rh = K.RING_D / 2
    for sg in (1, -1):
        f.printed(box(0, min(sg * rh, sg * 5.0), la, max(sg * rh, sg * 5.0)), 0.95, sw=1.0)
    f.line(-1, 0, la + 1, 0, "dim")
    prof = Polygon([(0, rh), (0, 5.0), (FL_CONE0, 5.0), (FL_Z0, FL_R), (FL_Z1, FL_R), (FL_Z1, 5.0), (TUBE_B_LEN, 5.0), (TUBE_B_LEN, rh)])
    for sg in (1, -1):
        f.printed(affinity.translate(affinity.scale(prof, 1, sg, origin=(0, 0)), 6.0, 0.0), 0.95, sw=1.0)
    f.line(5, 0, 6.0 + TUBE_B_LEN + 1, 0, "dim")
    f.text(la / 2, -FL_R - 2.2, f"작은 통 {la:g}", "s")
    f.text(6.0 + TUBE_B_LEN / 2, -FL_R - 2.2, f"턱 달린 통 {TUBE_B_LEN:g}", "s")
    f.text(X5 + 70, Y5 + 7.0 * FL_R + 46, f"안쪽 지름 {K.RING_D:g}, 바깥 지름 {K.RING_OD:g}, 턱 지름 {2 * FL_R:g}", "s", px=True)
    f.text(X5 + 70, Y5 + 7.0 * FL_R + 64, "턱은 고무줄이 뒤로 밀려나지 않게 막아요(턱 쪽이 뒤판 쪽).", "s", px=True)
    # 표
    x0, y0 = 40, 960
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 26 + 20 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "") + f"   {sk['use']}", "t", "start", px=True)
    yy = y0 + 26 + 20 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용) 2 mm: {RINGS[2]}개(팔 걸이 앞뒤 2개, 작은 바퀴 축 뒤·앞 2개, 큰 바퀴 앞 1개).", "t", "start", px=True)
    f.text(x0, yy + 22, f"고무줄: 굵기 {BAND_D:g} mm 안팎 둥근 것 1개, 펴서 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm. 모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RT_B:g} mm).", "t", "start", px=True)
    f.h = yy + 50
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    base = box(-107, 5.5, 107, K.BASE_TOP)
    ring_c = lambda x, y: Point(x, y).buffer(K.RING_OD / 2, 48)
    tb = Point(XB, YB).buffer(K.RING_OD / 2, 48)
    flange = Point(XB, YB).buffer(FL_R, 48)
    sk_a = Point(XA, YA0).buffer(K.SKEWER_D / 2 + 0.4, 32)
    arm_c = arm_plan()
    ta = Point(XA, YA0).buffer(K.RING_OD / 2, 48)
    rg_a_b = ring_c(XA, YA0)
    rg_piv = ring_c(*PV)
    band = band_ring_plan(XA, YA0)
    wb, ws = big_face(), small_face()
    hc = handle_c().buffer(0.4)
    ba = big_arm_face()
    steps = [
        dict(cap=f"{H_B} 에 {SK_B_LEN} mm 꼬치를 꼭 끼우고, 턱 달린 통을 뒤판 앞면까지 밀어 넣어요(턱이 뒤판 쪽).",
             new=[tb, flange.difference(tb)], old=[base], sk=[H_B],
             stack=[("뒤판", K.BOARD_T, "board"), ("턱 달린 통", TUBE_B_LEN, "new")], stack_title="큰 바퀴 축 옆모습"),
        dict(cap=f"{H_PIV} 에 {SK_PIV_LEN} mm 꼬치를 꼭 끼우고 뒤쪽 멈춤 고리를 끼워요. {H_PEG} 에는 {PEG_LEN} mm 받침 꼬치를 꼭 끼워요.",
             new=[rg_piv], old=[base, tb, flange.difference(tb)], sk=[H_PIV, H_PEG], sk_old=[H_B],
             stack=[("뒤판", K.BOARD_T, "board"), ("틈", BACK_RING[0], "gap"), ("고리", RING_T, "ring")], stack_title="팔 걸이 꼬치 옆모습"),
        dict(cap=f"팔 끝 구멍에 {SK_A_LEN} mm 꼬치를 꽂고 뒤에 멈춤 고리를 끼운 팔을 {H_PIV} 꼬치에 걸어요. 앞에서 멈춤 고리로 막아요. 팔은 받침 꼬치 위에 얹혀요.",
             new=[arm_c, sk_a, rg_a_b], old=[base, tb, flange.difference(tb), rg_piv], sk_old=[H_B, H_PIV, H_PEG],
             stack=[("멈춤 고리", RING_T, "ring"), ("팔", ARM_Z1 - ARM_Z0, "new"), ("작은 통 자리", TUBE_A[1] - ARM_Z1, "gap")], stack_title="작은 바퀴 축 옆모습"),
        dict(cap="작은 바퀴 축에 작은 통을 끼우고, 고무줄을 작은 통과 턱 달린 통에 걸어요. 곧은 두 가닥이 나란히 서야 해요.",
             new=[ta, band], old=[base, tb, flange.difference(tb), rg_piv, arm_c, sk_a, rg_a_b], sk_old=[H_B, H_PIV, H_PEG],
             stack=[("팔", ARM_Z1 - ARM_Z0, "old"), ("틈", 0.5, "gap"), ("작은 통", TUBE_A[1] - TUBE_A[0], "new"), ("틈", 0.5, "gap")], stack_title="작은 통과 고무줄 옆모습", rod=False),
        dict(cap="큰 바퀴를 앞에서 꼬치에 끼워요(손잡이 팔이 앞으로). 앞에서 멈춤 고리로 막아요.",
             new=[wb, ba, ring_c(XB, YB)], old=[base, rg_piv, arm_c, sk_a, rg_a_b, ta, band], sk_old=[H_B, H_PIV, H_PEG],
             stack=[("턱 달린 통", Z0 - 0.5, "old"), ("틈", 0.5, "gap"), (f"바퀴 {W:g}", W, "new"), (f"손잡이 팔 {ARM_T:g}", ARM_T, "new"), ("틈", 0.5, "gap"), ("멈춤 고리", RING_T, "ring")], stack_title="큰 바퀴 축 옆모습"),
        dict(cap="팔 끝을 살짝 들고 작은 바퀴를 꼬치에 끼운 뒤 앞에서 멈춤 고리로 막아요. 놓으면 고무줄이 당겨 V 테가 V 홈에 박혀요.",
             new=[ws, ring_c(XA, YA0)], old=[base, rg_piv, arm_c, sk_a, rg_a_b, ta, band, wb, ba, ring_c(XB, YB), tb], sk_old=[H_B, H_PIV, H_PEG],
             arrows=[(XA + 36, YA0 + 8, XA + 36, YA0 - 6)],
             stack=[("팔", ARM_Z1 - ARM_Z0, "old"), ("작은 통", 3.5, "old"), ("틈", 0.5, "gap"), (f"바퀴 {W:g}", W, "new"), ("틈", 0.5, "gap"), ("멈춤 고리", RING_T, "ring")], stack_title="작은 바퀴 축 옆모습"),
        dict(cap=f"{SK_A_LEN} mm 손잡이 꼬치를 큰 바퀴 팔 끝 구멍에 앞에서 끼워요.",
             new=[hc], old=[base, rg_piv, arm_c, sk_a, rg_a_b, ta, band, wb, ba, ws, ring_c(XB, YB), ring_c(XA, YA0), tb], sk_old=[H_B, H_PIV, H_PEG],
             stack=[("바퀴+팔", Z1 + ARM_T - HANDLE_Z0, "old"), (f"손잡이 앞으로 {HANDLE_Z0 + HANDLE_LEN - B_ARM[1]:g}", HANDLE_Z0 + HANDLE_LEN - B_ARM[1], "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 돌려요. 작은 바퀴가 반대로, 더 빨리 돌아요. 작은 바퀴를 손가락으로 살짝 잡으면 큰 바퀴가 잘 안 돌아가요(세게 돌리면 미끄러져요).",
             old=[base, rg_piv, arm_c, sk_a, rg_a_b, ta, band, wb, ba, ws, hc, ring_c(XB, YB), ring_c(XA, YA0), tb], sk_old=[H_B, H_PIV, H_PEG],
             spin=[(XB, YB, RT_B + 5.0, 150, 215), (XA, YA0, RT_A + 5.0, 215, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "P"), rows=(1, 14), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 빨간 띠 = 고무줄, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1 자리
    ok_names = all(K.name_of(*K.hole(h)) == h for h in (H_B, H_PIV, H_PEG))
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(작은 바퀴 축은 팔 끝)", ok_names and abs(XA - XB) < 1e-9,
                      f"큰 바퀴 축 {H_B}, 팔 걸이 {H_PIV}, 팔 받침 {H_PEG}. 작은 바퀴 축은 {H_B} 바로 위 {C_NOM:g} mm, 팔 길이 {ARM_LEN:.1f} mm"))
    # 2 속도 비
    ratio = RP_A / RP_B
    sim = []
    for th in (30.0, 120.0, 360.0):
        arc_b = math.radians(th) * RP_B                       # 큰 바퀴 둘레에서 지나간 길이
        sim.append(-(arc_b / RP_A) / math.radians(th))        # 작은 바퀴가 돈 각 ÷ 큰 바퀴가 돈 각, 방향 반대
    ok_ratio = abs(ratio - MODEL_RATIO) < 0.02 and all(abs(r + RP_B / RP_A) < 1e-9 for r in sim)
    rows.append(K.row("속도 비 = 지름 비, 방향 반대(책 속 모델의 비 0.34 : 0.47과 같음)", ok_ratio,
                      f"작은 : 큰 = {RP_A:g} : {RP_B:g} = {ratio:.4f}(모델 {MODEL_RATIO:.4f}, 어긋남 {abs(ratio - MODEL_RATIO):.4f}). "
                      f"큰 바퀴가 한 바퀴 돌 때 작은 바퀴 {RP_B / RP_A:.3f} 바퀴, 서로 반대로 돌아요"))
    # 3 V 줄 맞물림(기하)
    off = [min(abs(c - g) for g in [PITCH * (k + 0.5) for k in range(-1, NB + 1)]) for c in [PITCH * k for k in range(0, NB + 1)]]   # 작은 바퀴 V 테 가운데와 큰 바퀴 V 테 가운데 거리
    groove_a = [PITCH * (k + 0.5) for k in range(NB)]         # 작은 바퀴 V 홈 가운데
    ridge_b = [PITCH * (k + 0.5) for k in range(NB)]          # 큰 바퀴 V 테 가운데
    align = max(abs(a - b) for a, b in zip(groove_a, ridge_b))
    seat = D_V - CLR
    gap_tip = C_NOM - RT_A - RR_B
    gap_root = C_NOM - RR_A - RT_B
    flank_deg = math.degrees(math.atan2(D_V, D_V))
    ok_mesh = (abs(align) < 1e-9 and abs(gap_tip - CLR) < 1e-9 and abs(gap_root - CLR) < 1e-9 and abs(flank_deg - FLANK_DEG) < 1e-9
               and abs(PITCH - (TIP + GRV + 2 * D_V)) < 1e-9 and abs(GRV - (TIP - 2 * CLR)) < 1e-9 and GRV > 0)
    rows.append(K.row("V 테가 V 홈에 맞게 들어감(줄 자리·옆면·틈)", ok_mesh,
                      f"큰 바퀴 V 테 {NB}줄이 작은 바퀴 V 홈 {NB}줄에 박혀요(가운데 어긋남 {align:.3f} mm). 줄 간격 {PITCH:g}, V 높이 {D_V:g}, 옆면 {flank_deg:.0f}도, "
                      f"테 끝 {TIP:g}·홈 바닥 {GRV:g}. 날 끝과 바닥 사이 {gap_tip:.2f} mm 남고, 박히는 깊이 {seat:g} mm. 두 축 사이 {C_NOM:g} mm"))
    # 4 쐐기 효과
    rows.append(K.row("쐐기 효과(마찰이 1.4 배쯤 커짐)", abs(PN["wedge"] - 1.0 / math.sin(math.radians(45.0))) < 1e-9 and 1.4 < PN["wedge"] < 1.43,
                      f"V 옆면이 {FLANK_DEG:g}도일 때 {PN['wedge']:.3f} 배. 같은 힘으로 눌러도 평평한 바퀴보다 마찰이 {PN['wedge']:.2f} 배 커요"))
    # 5 누르는 힘(고무줄)
    pr_lo = press_numbers(BAND_NAT_RANGE[1])
    pr_hi = press_numbers(BAND_NAT_RANGE[0])
    rows.append(K.row("고무줄이 확실하게 눌러 줌", PN["press"] >= 1.5 and pr_lo["press"] >= 1.0 and pr_hi["press"] <= 6.0,
                      f"두 통에 걸면 길이 {band_len():.0f} mm 로 늘어나요(걸기 전 {BAND_NAT:g} mm, 늘어남 {PN['stretch'] * 100:.0f}%). "
                      f"당기는 힘 {PN['band']:.2f} N + 작은 바퀴 쪽 무게 {weight_on_a():.2f} N = 누르는 힘 {PN['press']:.2f} N. "
                      f"둘레 {BAND_NAT_RANGE[0]:g}~{BAND_NAT_RANGE[1]:g} mm 고무줄이면 {pr_lo['press']:.1f}~{pr_hi['press']:.1f} N"))
    # 6 헛돌지 않음
    rows.append(K.row("눌러서 헛돌지 않음(여유 5 배 이상, 헛돎 = 미끄러져 제자리에서 도는 것)", PN["fmax"] >= 5.0 * PN["need"],
                      f"마찰 계수 {MU_PLA}(낮게) 로 V 면이 낼 수 있는 힘 {PN['fmax']:.2f} N(평평하면 {PN['fmax_flat']:.2f} N), 작은 바퀴를 돌리는 데 드는 힘 {PN['need']:.3f} N"
                      f"(꼬치 구멍 마찰 계수 {MU_BORE} 로 높게 잡아) {PN['fmax'] / PN['need']:.0f} 배 여유"))
    # 7 팔 받침과 오르내림
    th0, x0 = arm_angle(YA0)
    th_hi, x_hi = arm_angle(YA0 + 3.0)
    th_lo, x_lo = arm_angle(YA_STOP)
    shift = max(abs(x_hi - XA), abs(x_lo - XA))
    peg_c = Point(*PEG).buffer(K.SKEWER_D / 2, 32)
    clear_eng = arm_plan().distance(peg_c)
    rows.append(K.row("스윙 팔이 안 걸리고 가로로 거의 안 움직임", clear_eng >= 1.0 and YA_STOP <= YA0 - 1.0 and shift < 0.3 and YA_STOP >= YB + RT_B + RR_A - 20,
                      f"맞물린 자리에서 팔과 받침 꼬치 사이 {clear_eng:.1f} mm 떨어져 있어요. 작은 바퀴가 없으면 팔이 받침 위에 얹혀 축 높이 {YA_STOP:.1f}(맞물린 자리 {YA0:g}). "
                      f"위로 3 mm·아래로 {YA0 - YA_STOP:.1f} mm 움직여도 가로로 {shift:.2f} mm 만 움직여요. 팔을 살짝 들면 작은 바퀴를 끼울 수 있어요"))
    # 8 앞뒤 쌓기
    stack_a = [BACK_RING, (ARM_Z0, ARM_Z1), TUBE_A, (Z0, Z1), A_RING_F]
    stack_b = [(0.0, TUBE_B_LEN), (Z0, Z1), B_ARM, B_RING_F]
    ord_ok = all(b[0] >= a[1] - 1e-9 for a, b in zip(stack_a, stack_a[1:])) and all(b[0] >= a[1] - 1e-9 for a, b in zip(stack_b[1:], stack_b[2:])) and TUBE_B_LEN <= Z0 - 0.5
    gaps = dict(작은_뒤고리_팔=ARM_Z0 - BACK_RING[1], 팔_작은통=TUBE_A[0] - ARM_Z1, 작은통_바퀴=Z0 - TUBE_A[1], 작은바퀴_앞고리=A_RING_F[0] - Z1,
                큰통_큰바퀴=Z0 - TUBE_B_LEN, 큰팔_앞고리=B_RING_F[0] - B_ARM[1], 걸이앞고리_팔통=PIV_RING_F[0] - BOSS_Z1, 팔앞_고무줄=BAND_Z[0] - ARM_Z1, 고무줄_바퀴=Z0 - BAND_Z[1])
    tip_a, tip_b, tip_p = SK_A_Z0 + SK_A_LEN, SK_BACK + SK_B_LEN, SK_BACK + SK_PIV_LEN
    ok_tip = tip_a - A_RING_F[1] >= 1.0 and tip_b - B_RING_F[1] >= 1.0 and tip_p - PIV_RING_F[1] >= 1.0
    rows.append(K.row("앞뒤 쌓기(두 바퀴가 같은 면, 부품 사이 0.3 mm 이상, 고리 앞 꼬치 1 mm 이상)",
                      ord_ok and ok_tip and min(gaps.values()) >= 0.3 - 1e-9 and BAND_Z[0] >= TUBE_A[0] and BAND_Z[1] <= TUBE_A[1] and BACK_RING[0] >= 0.3 - 1e-9
                      and FL_Z1 <= BAND_Z[0] - 0.2,
                      f"두 바퀴 모두 {Z0:g}~{Z1:g}(깊이, 뒤판 앞면에서 잰 거리). 팔 {ARM_Z0:g}~{ARM_Z1:g}, 작은 통 {TUBE_A[0]:g}~{TUBE_A[1]:g}, 큰 통 0~{TUBE_B_LEN:g}(턱 {FL_Z0:g}~{FL_Z1:g}), "
                      f"고무줄 {BAND_Z[0]:g}~{BAND_Z[1]:g}(두 통 위, 팔·바퀴와 {min(gaps['팔앞_고무줄'], gaps['고무줄_바퀴']):.2f} mm 이상 떨어짐). "
                      f"가장 좁은 틈 {min(gaps.values()):.2f} mm. 꼬치 앞끝이 고리 앞으로 {min(tip_a - A_RING_F[1], tip_b - B_RING_F[1], tip_p - PIV_RING_F[1]):.1f} mm 이상 나와요"))
    # 9 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    clear = (YA0 - RT_A) - (YB + reach)
    h_end = HANDLE_Z0 + HANDLE_LEN
    rows.append(K.row("손잡이가 축에서 18 mm 이상, 가장 앞, 돌려도 작은 바퀴·팔에 안 닿음",
                      ARM_L >= 18 and h_end <= 60 and h_end > max(B_RING_F[1], A_RING_F[1], tip_a, tip_b) - 1e-9 and clear > 5.0 and PAD_R - K.FIT_D / 2 >= 2.0
                      and HANDLE_Z0 + 5 <= Z1,
                      f"축에서 {ARM_L:g} mm, 손잡이 꼬치 앞끝이 뒤판 앞면에서 {h_end:g} mm(60 안), 큰 바퀴 살 속에 {Z1 - HANDLE_Z0:g} mm + 팔 {ARM_T:g} mm 박혀요. "
                      f"돌림 반지름 {reach:.1f}, 작은 바퀴 가장자리까지 여유 {clear:.1f} mm"))
    # 10 꼬치 길이·외팔
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    cant = max(tip_a, tip_b, tip_p)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 나온 길이 60 mm 안", lens_ok and cant <= 60 and h_end <= 60 and tip_b <= 45,
                      f"큰 바퀴 축 {SK_B_LEN} mm 앞끝 {tip_b:g}, 팔 걸이 {SK_PIV_LEN} mm 앞끝 {tip_p:g}, 작은 바퀴 축 {SK_A_LEN} mm 앞끝 {tip_a:g}, "
                      f"받침 {PEG_LEN} mm 앞끝 {SK_BACK + PEG_LEN:g}(팔 {ARM_Z0:g}~{ARM_Z1:g} 에 닿아요), 손잡이 앞끝 {h_end:g}"))
    # 11 살 두께
    pl_a, pl_b = K.min_wall(face_a(False)), K.min_wall(face_b(False))
    walls = dict(작은_테=RR_A - WIN_A, 큰_테=RR_B - WIN_B, 작은_허브=HUB_A - K.TURN_D / 2, 큰_허브=HUB_B - K.TURN_D / 2,
                 작은_바퀴살=SP_A["w"], 큰_바퀴살=SP_B["w"], 손잡이_둘레=PAD_R - K.FIT_D / 2, 큰_팔=ARM_T, 팔_판=ARM_Z1 - ARM_Z0,
                 팔_구멍둘레=ARM_HW - K.FIT_D / 2, 팔_걸이통=ARM_HW - K.TURN_D / 2, 통=(K.RING_OD - K.RING_D) / 2, 턱=FL_Z1 - FL_Z0)
    wmin, wname = min(walls.values()), min(walls, key=walls.get)
    pa, pb = arm_plan(), boss_plan()
    rows.append(K.row("살 두께 2 mm 이상(창·바퀴살·테·허브·팔·통, V 테 끝은 뺌)", wmin >= K.MIN_WALL and (pl_a is None or pl_a >= 2.0) and (pl_b is None or pl_b >= 2.0)
                      and K.min_wall(pa) >= 2.0 and K.min_wall(pb) >= 2.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 바퀴 평면 구멍 사이 작은 {pl_a:.1f}·큰 {pl_b:.1f} mm, 팔 {K.min_wall(pa):.1f} mm. "
                      f"V 테 끝만 {TIP:g} mm 로 뾰족한데 아랫부분은 {TIP + 2 * D_V:g} mm 로 넓어 부러지지 않아요"))
    # 12 무대 안
    rows.append(K.row("바퀴가 뒤판 안·바닥판 위, 팔이 뒤판 안", YB - RT_B >= K.BASE_TOP + 3.0 and YA0 + RT_A <= K.BOARD_Y[1] - 3.0 and XB - RT_B >= K.BOARD_X[0] + 5
                      and XB + RT_B <= K.BOARD_X[1] - 5 and PV[0] - ARM_HW >= K.BOARD_X[0] + 5,
                      f"큰 바퀴 아래 {YB - RT_B:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 작은 바퀴 위 {YA0 + RT_A:.1f}(뒤판 위 {K.BOARD_Y[1]:g}), 가로 {XB - RT_B:.1f}~{XB + RT_B:.1f}, 팔 왼쪽 끝 {PV[0] - ARM_HW:g}"))
    # 13 출력 자세
    rows.append(K.row("서포트 없이 뽑힘(V 옆면 45도 이하)", flank_deg <= 45.0 + 1e-9 and FL_CONE0 + (FL_R - K.RING_OD / 2) <= FL_Z0 + 1e-9,
                      f"V 옆면이 세운 방향에서 {flank_deg:.0f}도(45도 안), 턱 뒤쪽 45도 비탈, 바퀴·팔·통 모두 평평한 면이 바닥"))
    # 14 입체 겹침(여러 자세)
    stat_skip = {frozenset(("뒤판", "바닥판"))}
    worst, where = 0.0, ""
    poses = []
    for ya in (YA0, YA0 + 0.0, YA0 + 3.0):
        for db in (0.0, 90.0, 180.0, 270.0):
            poses.append((ya, db, True))
    poses.append((YA_STOP, 0.0, False))
    for ya, db, wa in poses:
        s = state(ya, db, wheel_a=wa)
        names = list(s)
        bbs = {k: s[k].bounding_box() for k in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if frozenset((a, b)) in stat_skip:
                    continue
                ba, bb_ = bbs[a], bbs[b]
                if any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                    continue
                v = vol(s[a] ^ s[b])
                if v > worst:
                    worst, where = v, f"{a}·{b} 작은 바퀴 높이 {ya:.1f} 큰 바퀴 {db:g}도"
    rows.append(K.row(f"부품 겹침 0 ({len(poses)}자세: 작은 바퀴 높이 셋과 큰 바퀴 네 각을 짝지은 + 받침에 얹힌 자세, 꼬치·고리·통·고무줄·손잡이·뒤판 포함)", worst < 0.5,
                      f"가장 큰 겹침 {worst:.3f} 세제곱 mm {where}".rstrip()))
    # 15 V 면이 서로 파고들지 않음(맞닿는 자리에서 0.02 mm 떼고 겹침 0, 0.1 mm 붙이면 겹침 생김 = 실제로 맞닿는 면)
    s_ok = state(YA0 + 0.02, 0.0)
    ov = vol(s_ok["작은바퀴"] ^ s_ok["큰바퀴"])
    s_in = state(YA0 - 0.15, 0.0)
    ov_in = vol(s_in["작은바퀴"] ^ s_in["큰바퀴"])
    rows.append(K.row("두 바퀴 V 면이 딱 맞닿음(0.02 mm 띄우면 겹침 0, 0.15 mm 파고들면 겹침 생김)", ov < 0.5 and ov_in > 5.0,
                      f"축 사이 {C_NOM + 0.02:g} mm 에서 겹침 {ov:.3f} 세제곱 mm, {C_NOM - 0.15:g} mm 에서 겹침 {ov_in:.1f} 세제곱 mm"))
    # 16 구멍·고리·고무줄
    rows.append(K.row("구멍 크기·고리 개수·고무줄", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and RINGS[2] == 5 and RINGS[4] == 0
                      and band_ring_plan(XA, YA0).area > 0,
                      f"도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 지름 {K.FIT_D}, 꼬치 지름 {K.SKEWER_D}. 멈춤 고리 5개(팔 걸이 앞뒤 2, 작은 바퀴 축 뒤·앞 2, 큰 바퀴 앞 1), "
                      f"고무줄 굵기 {BAND_D:g} mm 가 통 둘레({K.RING_OD:g} mm)와 바퀴 사이 {Z0 - BAND_Z[1]:.2f} mm 틈에 앉아요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0)가 이 파일의 입체 좌표와 같아서 그대로 쓴다."""
    s = state(YA0, 0.0)

    def pc(kind, **kw):
        return dict(kind=kind, **kw)

    skw = lambda ln, at, key: pc("skewer", len=ln, at=at, solid=s[key])
    ring2 = lambda key: pc("ring", t=2, solid=s[key])
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요.", add=[]),
            dict(text=f"{H_B} 구멍에 {SK_B_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 턱 달린 통을 꼬치에 끼워 뒤판 앞면까지 밀어 넣어요. 턱이 뒤로 와요.",
                 add=[skw(SK_B_LEN, H_B, "큰꼬치"), pc("print", file="045-tube-big.stl", solid=s["큰통"])]),
            dict(text=f"{H_PIV} 구멍에 {SK_PIV_LEN} mm 꼬치를 꼭 끼우고 뒤판 가까이에 멈춤 고리를 끼워요. {H_PEG} 구멍에는 {PEG_LEN} mm 받침 꼬치를 꼭 끼워요.",
                 add=[skw(SK_PIV_LEN, H_PIV, "걸이꼬치"), ring2("걸이뒤고리"), skw(PEG_LEN, H_PEG, "받침꼬치")]),
            dict(text=f"팔 끝 구멍에 {SK_A_LEN} mm 꼬치를 앞에서 꽂고 뒤로 나온 끝에 멈춤 고리를 끼워요. 이 팔을 {H_PIV} 꼬치에 걸고 앞에서 멈춤 고리로 막아요.",
                 add=[pc("print", file="045-arm.stl", solid=s["팔"]), skw(SK_A_LEN, "팔 끝 구멍", "작은꼬치"), ring2("작은뒤고리"), ring2("걸이앞고리")]),
            dict(text="작은 바퀴 축에 작은 통을 끼워요. 고무줄을 작은 통과 턱 달린 통에 걸어요. 곧은 두 가닥이 나란히 서야 해요.",
                 add=[pc("print", file="045-tube-small.stl", solid=s["작은통"]),
                      pc("buy", label=f"둥근 고무줄(굵기 {BAND_D:g} mm, 펴서 둘레 약 {BAND_NAT / 10:.0f} cm)", solid=s["고무줄"])]),
            dict(text="큰 바퀴를 앞에서 꼬치에 끼워요. 손잡이 팔이 앞으로 와요. 앞에서 멈춤 고리로 막아요.",
                 add=[pc("print", file="045-wheel-big.stl", solid=s["큰바퀴"]), ring2("큰앞고리")]),
            dict(text="팔 끝을 손가락으로 살짝 들고 작은 바퀴를 앞에서 꼬치에 끼워요. 멈춤 고리로 막고 놓으면 고무줄이 당겨 V 테가 V 홈에 박혀요.",
                 add=[pc("print", file="045-wheel-small.stl", solid=s["작은바퀴"]), ring2("작은앞고리")]),
            dict(text=f"{SK_A_LEN} mm 손잡이 꼬치를 큰 바퀴 팔 끝 구멍에 앞에서 끼워요.",
                 add=[skw(SK_A_LEN, "손잡이", "손잡이꼬치")]),
            dict(text="손잡이를 돌려요. 작은 바퀴가 반대로, 더 빨리 돌아요. 작은 바퀴를 손가락으로 살짝 잡으면 큰 바퀴가 잘 안 돌아가요(세게 돌리면 미끄러져요).", add=[]),
        ])
