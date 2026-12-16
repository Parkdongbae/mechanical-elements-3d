# 085 캠으로 들어 올리는 낙하 막대(구멍판 방식) — 굽은 캠 팔 둘이 달린 축이 계속 돌면서 세로 막대의 돌기를 밑에서 밀어 올리고,
# 놓으면 막대(아래 끝에 무거운 머리)가 제 무게로 떨어져 모루를 쳐요. 광석을 찧는 스탬프예요. 한 바퀴에 두 번 떨어져요.
# 3D 모델(src/mm507/models/m085.ts, kit/k083.ts, 설계표 docs/mm507-sheets/085.md)과 같은 원리·같은 부품(굽은 팔 둘 캠, 돌기와 머리가 달린 막대, 모루)이에요.
#   캠 = 구멍 K9 꼬치 둘레를 시계로 돌아요. 팔의 일하는 면은 기초원 반지름 15 mm 의 인벌류트(감긴 실을 풀 때 끝이 그리는 곡선)라서
#        평평한 돌기 밑면을 언제나 같은 세로선에서 받치며 막대를 일정한 빠르기로 올려요. 팔 끝을 지나면 막대가 떨어져요.
#   막대 = 돌기(앞으로 나온 평평한 받침)가 캠 팔 위에 얹히고, 위·아래 두 꼬치가 긴 홈을 꿰어 세로로만 오르내리게 잡아요. 아래 끝 머리가 모루 위에 앉아요.
#   모루 = 바닥판 위에 얹고 꼬치 둘로 뒤판에 걸어요. 손으로 돌리는 손잡이는 모델에 없던 보충 부품(캠과 한 몸인 팔 + 꼬치 손잡이).
# 좌표: x 오른쪽, y 위(바닥판 윗면 8), d = 뒤판 앞면에서 앞으로 잰 거리(입체의 z 와 같은 쪽).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 85
NAME = "캠으로 들어 올리는 낙하 막대"
MODEL = "m085"

# ═════════════════ 3D 모델 치수(캠 쪽은 모델 × 50 mm × 1.5) ═════════════════
SC = 1.5                                 # 모델 치수를 뽑을 수 있게 1.5 배로 키웠어요(허브·팔 살이 2 mm 이상 되게)
MODEL_CAM = (0.224 * 50, 2.0 * 50)       # 캠 축(11.2, 100)
MODEL_RB, MODEL_RT, MODEL_RH = 0.2 * 50, 0.32 * 50, 0.1 * 50    # 기초원·끝·허브 반지름 10·16·5
MODEL_LIFT = 0.2211 * 50                 # 가장 들린 높이 11.06 (모델)
MODEL_DROP_RAD = 0.3                     # 모델에서 떨어지는 데 드는 캠 각(라디안)

RB, RH = MODEL_RB * SC, MODEL_RH * SC    # 기초원 15, 허브 7.5
RT_NOM = 25.0                            # 끝 반지름(둥글게 깎고 나면 24 mm = 모델 16 × 1.5)
TIP_OPEN = 1.0                           # 팔 끝을 둥글게(살 2 mm 이상)
T0 = 0.25                                # 돌기가 쉬는 높이 = 기초원 × T0 (모델 그대로)
YB = RB * T0                             # 돌기 밑면이 캠 축 위로 3.75 mm
BX0, BX1 = -20.25, -13.0                 # 돌기 밑면의 가로 범위(캠 축 기준). 모델 −20.25 ~ −12.75
STUD_H = 5.25                            # 돌기 높이(모델 0.07 × 50 × 1.5)

# ═════════════════ 구멍판 위 자리 ═════════════════
CAM_H = "K9"
GUIDE_HOLES = ("I6", "I13")              # 막대를 꿰는 안내 꼬치 둘(아래·위)
ANV_HOLES = ("H1", "J1")                 # 모루 걸이 꼬치 둘
CAM_AX = K.hole(CAM_H)                   # (0, 100)
GUIDE_XY = [K.hole(h) for h in GUIDE_HOLES]       # (−20, 70), (−20, 140)
ANV_XY = [K.hole(h) for h in ANV_HOLES]           # (−30, 20), (−10, 20)
XR = GUIDE_XY[0][0]                      # 막대 가운데선 x = −20
BASE_TOP = K.BASE_TOP                    # 8

# ═════════════════ 막대·머리·모루 ═════════════════
ROD_W, ROD_T = 14.0, 6.0                 # 막대 가로, 두께(뒤판 쪽이 바닥)
ROD_TOP = 146.0                          # 쉴 때 막대 꼭대기 높이
HEAD_W0, HEAD_W1, HEAD_H, HEAD_T = 34.0, 18.0, 18.0, 12.0     # 머리: 아래 폭·위 폭·높이·두께(사다리꼴, 모델은 22.5·12·12.5 에 13)
STUD_ZF = 7.1                            # 돌기가 막대 앞면에서 앞으로 나온 길이
ANV_W, ANV_TOP, ANV_T = 44.0, 26.0, 14.0         # 모루: 가로, 윗면 높이, 두께
ANV_WIN = (XR - 5.0, 10.5, XR + 5.0, 18.5)       # 모루 가운데 창(가볍게)
SLOT_MARGIN = 1.0                        # 쉴 때 꼬치와 홈 끝 사이
LIFT_ALLOW = 17.6                        # 홈이 허락하는 오름(가장 들린 높이 16.6 + 꼬치 놀음)

# ═════════════════ 앞뒤 거리 d(뒤판 앞면 = 0) ═════════════════
ROD_D0 = 0.3                             # 막대 뒷면(뒤판에서 0.3 띄움)
ROD_D1 = ROD_D0 + ROD_T                  # 6.3
GRING_D = 6.6                            # 안내 꼬치 끝 고리(막대 앞면에서 0.3 띄움)
CAM_D0, CAM_T = 8.0, 6.0                 # 캠 판 뒷면 8 (뒤쪽 두꺼운 고리 둘 = 8 mm), 두께 6
ARM_T = 9.0                              # 손잡이 팔 두께(꼬치 9 mm 물림)
CAM_D1 = CAM_D0 + CAM_T                  # 14
ARM_D1 = CAM_D1 + ARM_T                  # 23
CAM_RING_D = ARM_D1 + 0.3                # 캠 앞 고리 23.3
HANDLE_LEN = 40
HANDLE_END = CAM_D1 + HANDLE_LEN         # 54
HAND_R, HAND_DEG = 18.0, 196.0           # 손잡이 구멍: 축에서 18 mm, 캠 로컬 196°(팔 끝 쪽이라 받침 없이 뽑혀요)
ARM_W = 9.6
GRIP = 18.0
CAM_SK_END, GUIDE_SK_END, ANV_SK_END = 27.0, 12.0, 17.0     # 꼬치 앞 끝 d(35·20·25 mm)
ANV_RING_D = ANV_T + 0.3

PLAY = 0.3                               # 꼬치 놀음(±)
G = 9810.0                               # mm/s²
MU_LIST = (0.3, 0.5)
RHO_PLA, FILL = 1.24e-3, 0.55            # g/mm³, 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
G_ACC = 9.81e-3                          # N/g

# ═════════════════ 꼬치·고리·사는 것 ═════════════════
SKEWERS = [
    dict(len=35, count=1, use="캠 축(캠이 이 둘레를 돌아요)", at=[CAM_H]),
    dict(len=20, count=2, use="막대 안내 꼬치(막대의 긴 홈을 꿰어요)", at=list(GUIDE_HOLES)),
    dict(len=25, count=2, use="모루 걸이", at=list(ANV_HOLES)),
    dict(len=HANDLE_LEN, count=1, use="손잡이(캠 팔 끝 구멍에 앞에서 꽂음)", at=[]),
]
RINGS = {2: 5, 4: 2}   # 얇은 것: 캠 앞 1 + 안내 꼬치 끝 2 + 모루 꼬치 끝 2 / 두꺼운 것: 캠 뒤 2
BUY = []


# ═════════════════ 도우미 ═════════════════
def _cyl(r, z0, z1, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((0.0, 0.0, z0))


def _sk(x, y, d_end, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return _cyl(r, -K.BOARD_T - 2.0, d_end, n=32).translate((x, y, 0))


def _ring(x, y, d0, t):
    return (_cyl(K.RING_OD / 2, d0, d0 + t, n=48) - _cyl(K.RING_D / 2, d0 - 1, d0 + t + 1, n=48)).translate((x, y, 0))


def rot_pt(p, deg, c=(0.0, 0.0)):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


# ═════════════════ 캠 윤곽(모델 k85CamOutline 을 1.5 배) ═════════════════
def _P(r, a):
    return (r * math.cos(a), r * math.sin(a))


@lru_cache(None)
def cam_raw():
    """굽은 팔 둘(180° 간격). 일하는 면 = 기초원 RB 의 인벌류트, 등 쪽 = 오목한 굽이, 가운데 = 허브. 캠 각 0 자세"""
    tmax = math.sqrt((RT_NOM / RB) ** 2 - 1)
    pts = []

    def arm(g0):
        pts.append(_P(RH, g0))
        for i in range(29):
            t = i / 28 * tmax
            a = g0 + t
            pts.append((RB * (math.cos(a) + t * math.sin(a)), RB * (math.sin(a) - t * math.cos(a))))
        tip = pts[-1]
        tip_a = math.atan2(tip[1], tip[0])
        end = _P(RH, tip_a + 0.95)
        ctl = _P(0.15 * 50 * SC, tip_a + 0.1)
        for i in range(1, 15):
            u = i / 14
            pts.append(((1 - u) ** 2 * tip[0] + 2 * u * (1 - u) * ctl[0] + u * u * end[0],
                        (1 - u) ** 2 * tip[1] + 2 * u * (1 - u) * ctl[1] + u * u * end[1]))
        a_end, a_next = tip_a + 0.95, g0 + math.pi
        span = a_next - a_end
        while span < 0:
            span += 2 * math.pi
        while span >= 2 * math.pi:
            span -= 2 * math.pi
        for i in range(1, 8):
            pts.append(_P(RH, a_end + span * i / 8))

    arm(math.pi)
    arm(2 * math.pi)
    return Polygon(pts).buffer(0)


@lru_cache(None)
def cam_plan():
    """뽑는 캠 모양: 끝을 반지름 TIP_OPEN 으로 둥글게(끝이 2 mm 보다 얇아지지 않게)"""
    p = cam_raw().buffer(-TIP_OPEN, join_style=1, resolution=24).buffer(TIP_OPEN, join_style=1, resolution=24)
    return p.simplify(0.01)


@lru_cache(None)
def cam_pts():
    return np.array(shapely.segmentize(cam_plan().exterior, 0.05).coords)


def hand_xy():
    a = math.radians(HAND_DEG)
    return (HAND_R * math.cos(a), HAND_R * math.sin(a))


@lru_cache(None)
def arm_plan():
    """손잡이 팔(캠 판 위 층): 허브 둘레 + 손잡이 구멍까지 둥근 끝 막대. 끝이 캠 판 가장자리 밖으로 1.8 mm 나와요
    (구멍을 판 가장자리에서 가장 먼 자리(축에서 18 mm, 196도)에 뒀어요. 더 줄이면 구멍 둘레 살이 2 mm 아래가 돼요)"""
    return unary_union([K.stadium((0.0, 0.0), hand_xy(), ARM_W), Point(0, 0).buffer(RH, 64)])


# ═════════════════ 입체 ═════════════════
def cam():
    """캠 판(굽은 팔 둘, 뒷면이 바닥 z=0) + 그 위 손잡이 팔(한 몸). 축이 원점. 뽑는 자세 그대로"""
    hx, hy = hand_xy()
    disk = cam_plan().difference(K.turn_hole())
    arm = arm_plan().difference(K.turn_hole()).difference(K.fit_hole(hx, hy))
    return K.layers([(disk, 0.0, CAM_T), (arm, CAM_T, CAM_T + ARM_T)])


def _slot_len():
    return LIFT_ALLOW + K.SKEWER_D + 2 * SLOT_MARGIN


def slot_span(i):
    """막대 안 홈의 위·아래 끝 높이(막대 부품 좌표: 머리 밑면이 y=0). i=0 아래 꼬치, 1 위 꼬치. 쉴 때 꼬치가 홈 위 끝에서 SLOT_MARGIN 아래"""
    yc = GUIDE_XY[i][1] - ANV_TOP
    top = yc + K.SKEWER_D / 2 + SLOT_MARGIN
    return top - _slot_len(), top


def rod_plan():
    """막대 앞에서 본 모양(x: 막대 가운데선 0, y: 머리 밑면 0). 머리(사다리꼴) + 막대 + 긴 홈 둘"""
    rod_h = ROD_TOP - ANV_TOP
    head = Polygon([(-HEAD_W0 / 2, 0), (HEAD_W0 / 2, 0), (HEAD_W1 / 2, HEAD_H), (-HEAD_W1 / 2, HEAD_H)])
    body = box(-ROD_W / 2, HEAD_H - 1.0, ROD_W / 2, rod_h)
    p = unary_union([head, body])
    slots = []
    for i in (0, 1):
        lo, hi = slot_span(i)
        slots.append(K.stadium((0.0, lo + K.TURN_D / 2), (0.0, hi - K.TURN_D / 2), K.TURN_D))
    return p.difference(unary_union(slots))


def stud_box():
    """돌기(막대 부품 좌표). 가로는 막대 가운데선 기준, 밑면 높이는 머리 밑면 기준"""
    y0 = CAM_AX[1] + YB - ANV_TOP
    return (CAM_AX[0] + BX0 - XR, y0, CAM_AX[0] + BX1 - XR, y0 + STUD_H)


def rod():
    """막대 = 머리 + 막대 + 돌기(한 몸). 뒤판 쪽 면이 바닥 z=0. 머리는 두께 12, 막대는 6, 돌기는 막대 앞면에서 앞으로 STUD_ZF"""
    plan = rod_plan()
    body = K.layers([(plan.intersection(box(-HEAD_W0, -1, HEAD_W0, HEAD_H - 0.5 + 0.001)), 0.0, HEAD_T),
                     (plan.difference(box(-HEAD_W0, -1, HEAD_W0, HEAD_H - 0.5)), 0.0, ROD_T)])
    x0, y0, x1, y1 = stud_box()
    stud = K.prism(box(x0, y0, x1, y1), ROD_T - 0.5, ROD_T + STUD_ZF)
    return body + stud


def anv_plan():
    holes = [K.fit_hole(x, y) for x, y in ANV_XY]
    body = box(XR - ANV_W / 2, BASE_TOP, XR + ANV_W / 2, ANV_TOP)
    return body.difference(unary_union(holes + [box(*ANV_WIN)]))


def anvil():
    return K.prism(anv_plan(), 0.0, ANV_T)


PARTS = [
    dict(file="085-cam.stl", label="굽은 팔 둘 캠 + 손잡이 팔(한 몸)", count=1, make=cam, pose="캠 판(팔 둘)이 바닥에 닿고 손잡이 팔이 위로 가게 뽑아요(받침 없음)"),
    dict(file="085-rod.stl", label="막대 + 돌기 + 머리(한 몸)", count=1, make=rod, pose="뒤판에 닿는 납작한 면을 바닥에 놓고, 돌기와 머리가 위를 향하게 해서 뽑아요(받침 없음). 때리는 면이 층 방향이라 안 갈라져요"),
    dict(file="085-anvil.stl", label="모루(머리가 떨어져 부딪히는 받침)", count=1, make=anvil, pose="뒤판에 닿는 납작한 면을 바닥에 놓고 눕혀 뽑아요(받침 없음). 때리는 윗면이 층 방향이라 안 갈라져요"),
]


# ═════════════════ 자리 계산(조립 좌표) ═════════════════
def cam_solid(th, dx=0.0, dy=0.0, dz=0.0):
    """캠을 시계 방향으로 th도 돌린 자세"""
    return cam().rotate((0, 0, -th)).translate((CAM_AX[0] + dx, CAM_AX[1] + dy, CAM_D0 + dz))


def handle_solid(th, dx=0.0, dy=0.0):
    hx, hy = rot_pt(hand_xy(), -th)
    return _cyl(K.SKEWER_D / 2, CAM_D1, HANDLE_END, 32).translate((CAM_AX[0] + dx + hx, CAM_AX[1] + dy + hy, 0.0))


def rod_solid(lift=0.0, dx=0.0, dz=0.0):
    return rod().translate((XR + dx, ANV_TOP + lift, ROD_D0 + dz))


def anvil_solid():
    return anvil()


def statics(skip=()):
    s = []
    cx, cy = CAM_AX
    s.append(("모루", anvil_solid()))
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        s.append((f"모루 꼬치 {h}", _sk(x, y, ANV_SK_END)))
        s.append((f"모루 고리 {h}", _ring(x, y, ANV_RING_D, 2.0)))
    s.append(("캠 꼬치", _sk(cx, cy, CAM_SK_END)))
    s.append(("캠 뒤 고리", _ring(cx, cy, 0.0, 4.0) + _ring(cx, cy, 4.0, 4.0)))
    s.append(("캠 앞 고리", _ring(cx, cy, CAM_RING_D, 2.0)))
    for h, (x, y) in zip(GUIDE_HOLES, GUIDE_XY):
        s.append((f"안내 꼬치 {h}", _sk(x, y, GUIDE_SK_END)))
        s.append((f"안내 고리 {h}", _ring(x, y, GRING_D, 2.0)))
    return [t for t in s if t[0] not in skip]


# ═════════════════ 움직임: 캠 윤곽으로 막대가 오르내리는 것(실제 윤곽을 돌려서 잼) ═════════════════
def env(th, dx=0.0, dy=0.0, x0=None, x1=None):
    """캠이 시계로 th(라디안) 돈 자세에서 돌기 가로 범위 안의 캠 윤곽 가장 높은 곳(캠 축 기준 높이)"""
    x0 = BX0 if x0 is None else x0
    x1 = BX1 if x1 is None else x1
    pts = cam_pts()
    c, s = math.cos(th), math.sin(th)
    xr = pts[:, 0] * c + pts[:, 1] * s + dx
    yr = -pts[:, 0] * s + pts[:, 1] * c + dy
    m = (xr >= x0) & (xr <= x1)
    return float(yr[m].max()) if m.any() else -1e9


def support(th, dx=0.0, dy=0.0, x0=None, x1=None, yb=None):
    """캠이 받쳐 올린 높이(0 이상). 캠 윤곽은 돌기 밑면 아래에서 올라오는 것만 세요"""
    yb = YB if yb is None else yb
    return max(0.0, env(th, dx, dy, x0, x1) - yb)


@lru_cache(None)
def lift_table(step_deg=0.5):
    n = int(round(360 / step_deg))
    return [support(math.radians(i * step_deg)) for i in range(n)]


def motion_stats():
    tb = lift_table()
    st = 0.5
    peak = max(tb)
    i_peak = tb.index(peak)
    # 반 바퀴(180°) 주기 안에서: 쉬는 구간(연속) 길이, 올리기 시작, 올리는 구간
    half = int(180 / st)
    per = tb[:half]
    rest = [v < 1e-6 for v in per]
    dbl = rest * 2
    cur = best = 0
    for v in dbl:
        cur = cur + 1 if v else 0
        best = max(best, cur)
    best = min(best, half)
    lift0 = next(i for i in range(half) if rest[i - 1] and not rest[i]) * st
    cliff = max(range(half), key=lambda i: per[i] - per[(i + 1) % half]) * st      # 올림이 가장 크게 줄어드는 곳(떨어지기 시작)
    # 올리는 동안 속도: 인벌류트라서 캠 1라디안 도는 동안 기초원 반지름만큼 일정하게 오름
    ramp = [(i * st, tb[i]) for i in range(half) if 2.0 < tb[i] < peak - 2.0 and i < i_peak % half + 1]
    ramp = [(a, v) for a, v in ramp if a < cliff]
    slope = (ramp[-1][1] - ramp[0][1]) / math.radians(ramp[-1][0] - ramp[0][0])
    dev = max(abs(v - (ramp[0][1] + slope * math.radians(a - ramp[0][0]))) for a, v in ramp)
    return dict(peak=peak, peak_th=i_peak * st, rest_deg=best * st, lift_start=lift0, cliff=cliff, slope=slope, dev=dev,
                ramp_deg=ramp[-1][0] - ramp[0][0])


def simulate(rev_per_s, revs=2.0, th0=-20.0, dt=1.0e-4, dx=0.0, dy=0.0, rdx=0.0, adj=0.0, dir_=1.0):
    """캠을 일정한 빠르기로 돌리며 막대를 풂. 막대는 중력으로 내려오고, 캠 팔이 밑에서 받치면 따라 올라가며, 모루 위(높이 0)에서 멈춰요.
    dx·dy = 캠 축 어긋남, rdx = 막대 가로 어긋남, adj = 모루 높이 어긋남(막대가 앉는 높이). 돌려주는 것: 모루를 친 횟수와 때의 캠 각·떨어진 속도, 가장 높이 오른 높이"""
    om = 2 * math.pi * rev_per_s * dir_
    th = math.radians(th0)
    L = 0.0
    v = 0.0
    air = False
    hits, maxL, grazes = [], 0.0, 0
    tend = th + 2 * math.pi * revs * dir_
    x0, x1 = BX0 + rdx, BX1 + rdx
    yb = YB + adj
    prev_sup = 0.0
    while (th < tend) if dir_ > 0 else (th > tend):
        thn = th + om * dt
        sup = env(thn, dx, dy, x0, x1) - yb
        v -= G * dt
        ln = L + v * dt
        fl = max(sup, 0.0)
        if ln <= fl:
            if sup > 0:                                 # 캠 팔이 받침(올라가는 동안)
                if air and L - fl > 0.05:
                    grazes += 1                         # 떨어지다 캠에 걸림
                v = 0.0
            else:                                       # 모루 위
                if air and v < -1e-6:
                    hits.append((math.degrees(thn) % 360.0, -v))
                v = 0.0
            air = False
            ln = fl
        elif ln > fl + 1e-6:
            air = True
        L = ln
        th = thn
        maxL = max(maxL, L)
        prev_sup = sup
    return dict(hits=hits, n=len(hits), maxL=maxL, grazes=grazes)


def fall_stats(rev_per_s=1.0):
    s = simulate(rev_per_s, revs=2.0)
    return s


@lru_cache(None)
def reverse_jam():
    """반시계로 돌리면: 처음 캠 윤곽이 쉬는 돌기와 겹치는 자리와 그때 캠이 돌기를 미는 방향.
    미는 힘이 아래·옆을 향하면 막대는 모루와 홈에 막혀 못 움직여요(걸림)"""
    cp = cam_plan()
    sb = box(BX0, YB, BX1, YB + STUD_H)
    d, first = 0.0, None
    while d < 360:
        c = affinity.rotate(cp, d, origin=(0, 0))                   # 반시계로 d도
        if c.intersection(sb).area > 1e-6:
            first = d
            break
        d += 0.05
    c2 = affinity.rotate(cp, first - 0.05, origin=(0, 0))
    ext = c2.exterior
    s = ext.project(Point(BX1, YB + STUD_H))                       # 돌기 오른쪽 위 모서리 근처 캠 윤곽의 바깥 방향
    p0, p1 = ext.interpolate(s - 0.3), ext.interpolate(s + 0.3)
    tx, ty = p1.x - p0.x, p1.y - p0.y
    nn = math.hypot(tx, ty)
    tx, ty = tx / nn, ty / nn
    nx, ny = ty, -tx
    pm = ext.interpolate(s)
    if c2.contains(Point(pm.x + nx * 0.5, pm.y + ny * 0.5)):
        nx, ny = -nx, -ny
    return dict(deg=first, nx=nx, ny=ny, x=pm.x, y=pm.y)


HAND_PUSH = 20.0                         # 손잡이를 억지로 미는 힘(뉴턴, 힘센 손, 약 2 킬로그램 무게)


@lru_cache(None)
def reverse_load():
    """반시계로 억지로 돌려 걸렸을 때: 손잡이 힘이 캠 팔 뒤쪽이 돌기 모서리에 닿는 곳에 거는 힘, 그 곳 팔의 가장 가는 단면의 굽힘 응력(N/mm²)과
    돌기 뿌리(막대 앞면에서 앞으로 나온 곳)의 굽힘 응력. 힘은 돌림힘 = 힘 × (축에서 힘의 줄까지 수직 거리)로 구해요"""
    rv = reverse_jam()
    px, py, nx, ny = rv["x"], rv["y"], rv["nx"], rv["ny"]
    arm = abs(px * ny - py * nx)
    F = HAND_PUSH * HAND_R / arm
    rc = math.hypot(px, py)
    cp = cam_plan()
    worst, wr = 0.0, 0.0
    for r in np.arange(RH + 1.0, rc - 0.5, 0.5):
        ring = Point(0, 0).buffer(r + 0.25, 128).difference(Point(0, 0).buffer(r - 0.25, 128))
        b = cp.intersection(ring).area / 0.5 / 2                  # 팔 하나의 폭
        if b < 1e-6:
            continue
        sg = 6 * F * (rc - r) / (CAM_T * b * b)
        if sg > worst:
            worst, wr = sg, r
    # 돌기 뿌리: 힘이 돌기 모서리(캠 판 가운데 높이)에 걸려 돌기를 막대 앞면에서 구부려요
    lever = (CAM_D0 + CAM_T / 2) - ROD_D1 + 0.5
    x0, y0, x1, y1 = stud_box()
    sgx = 6 * (F * abs(nx)) * lever / (STUD_H * (x1 - x0) ** 2)
    sgy = 6 * (F * abs(ny)) * lever / ((x1 - x0) * STUD_H ** 2)
    return dict(F=F, arm=worst, arm_r=wr, stud=max(sgx, sgy), rc=rc)


# ═════════════════ 무게와 힘: 올릴 때 끼지 않는지, 놓으면 확실히 떨어지는지 ═════════════════
@lru_cache(None)
def rod_mass():
    """막대 입체의 무게(g, 채움 보정)와 무게중심(막대 부품 좌표: x 가운데선 0, y 머리 밑면 0, d 뒤판 쪽 면 0)"""
    tm = K.to_mesh(rod())
    tm = trimesh.Trimesh(vertices=tm.vertices, faces=tm.faces, process=True)
    c = tm.center_mass
    v = float(tm.volume)
    return dict(com=(float(c[0]), float(c[1]), float(c[2])), vol=v, g=v * RHO_PLA * FILL, g_solid=v * RHO_PLA)


def lift_solve(pt, u, xg, yg, mu_g):
    """막대가 위로 올라가는 중의 힘 균형(무게 1). 캠이 돌기에 주는 힘 = N·u(N 은 수직항력 크기, u = 닿은 면의 수직 방향 + 마찰),
    두 안내 꼬치는 홈 벽이 옆으로 R 을 밀고 닿은 곳에서 마찰 mu_g·|R| 이 아래로 걸려요. 필요한 N 을 돌려줘요(풀이가 없으면 inf = 끼임)"""
    rs = K.SKEWER_D / 2
    (xl, yl), (xu, yu) = GUIDE_XY
    xc, yc = pt
    best = math.inf
    for s1 in (1, -1):
        for s2 in (1, -1):
            ax_l, ax_u = xl + s1 * rs, xu + s2 * rs      # R 이 +x 이면 꼬치 오른쪽 면이 홈 벽에 닿아요
            M = np.array([
                [u[0], 1.0, 1.0],
                [u[1], -mu_g * s1, -mu_g * s2],
                [xc * u[1] - yc * u[0], -yl - mu_g * s1 * ax_l, -yu - mu_g * s2 * ax_u],
            ])
            rhs = np.array([0.0, 1.0, xg])
            try:
                n, rl, ru = np.linalg.solve(M, rhs)
            except np.linalg.LinAlgError:
                continue
            if n > 0 and s1 * rl >= -1e-9 and s2 * ru >= -1e-9:
                best = min(best, n)
    return best


@lru_cache(None)
def _ring_order():
    """캠 윤곽 점들을 이어진 차례로(윤곽을 따라 이웃 점의 방향을 재기 위해)"""
    return cam_pts()


def _contact(th, dx=0.0, dy=0.0):
    """캠이 시계로 th(라디안) 돈 자세에서 돌기 밑면과 닿은 곳: (닿은 점 x, y(캠 축 기준), 닿은 면의 위쪽 수직 방향 (nx, ny), 모서리 닿음 여부).
    돌기 밑면 가운데(모서리 아님)에 닿으면 수직 방향은 돌기 밑면의 것(0, 1). 돌기 오른쪽 아래 모서리에 닿으면 캠 윤곽의 수직 방향"""
    pts = cam_pts()
    c, s = math.cos(th), math.sin(th)
    X = pts[:, 0] * c + pts[:, 1] * s + dx
    Y = -pts[:, 0] * s + pts[:, 1] * c + dy
    m = (X >= BX0) & (X <= BX1)
    i = int(np.argmax(np.where(m, Y, -1e9)))
    x, y = float(X[i]), float(Y[i])
    if x < BX1 - 0.03:
        return x, y, 0.0, 1.0, False
    mk = (np.abs(X - x) < 1.2) & (np.abs(Y - y) < 1.2) & (X <= x + 1e-9)
    if mk.sum() < 3:
        return x, y, 0.0, 1.0, True
    a = np.polyfit(X[mk], Y[mk], 1)[0]                  # 캠 윤곽의 기울기(돌기 안쪽에서 모서리까지의 윤곽)
    nn = math.hypot(a, 1.0)
    return x, y, -a / nn, 1.0 / nn, True


@lru_cache(None)
def jam_stats():
    """올리는 동안 0.1° 마다 실제 윤곽에서 닿은 곳을 잡고 막대(무게중심은 실제 입체)의 힘 균형을 풀어, 캠이 막대 무게의 몇 배로 밀어야 하는지(N/W)와
    압력각(닿은 면의 수직 방향과 막대가 오르는 방향 사이 각)을 마찰 0.3·0.5 에서 잼. 마찰은 닿은 곳에서 미끄러지는 쪽의 반대로 걸려요"""
    m = rod_mass()
    cx, cy, _ = m["com"]
    out = {}
    phi = 0.0
    edge_n = 0
    for mu in MU_LIST:
        worst, worst_th, n = 0.0, 0.0, 0
        hand = 0.0
        for k in range(0, 3600):
            th_deg = k * 0.1
            th = math.radians(th_deg)
            sp = support(th)
            sp2 = support(th + math.radians(0.1))
            if sp <= 0.05 or sp2 - sp <= 1e-6:                  # 올리는 중만(꼭대기 지나 떨어지는 쪽 뺌)
                continue
            xr, yr, nx, ny, edge = _contact(th)
            rate = (sp2 - sp) / math.radians(0.1)
            tx, ty = ny, -nx                                     # 닿은 면의 접선(오른쪽으로)
            vcx, vcy = yr, -xr                                   # 캠 면 닿은 점의 속도(시계 방향, 1 라디안/초)
            vrx, vry = -vcx, rate - vcy                          # 막대가 캠 면에 대해 미끄러지는 속도
            sg = vrx * tx + vry * ty
            fs = -mu * (1.0 if sg > 0 else -1.0)
            u = (nx + fs * tx, ny + fs * ty)
            pt = (CAM_AX[0] + xr, CAM_AX[1] + yr)
            N = lift_solve(pt, u, XR + cx, ANV_TOP + sp + cy, mu)
            n += 1
            if N > worst:
                worst, worst_th = N, th_deg
            if mu == MU_LIST[0]:
                phi = max(phi, math.degrees(math.acos(max(-1.0, min(1.0, ny)))))
                edge_n += 1 if edge else 0
            if math.isfinite(N):
                tq = abs(xr * u[1] - yr * u[0]) * N * m["g"] * G_ACC + mu * (K.TURN_D / 2) * math.hypot(*u) * N * m["g"] * G_ACC
                hand = max(hand, tq / HAND_R)
        out[mu] = dict(worst=worst, th=worst_th, n=n, hand=hand)
    out["phi"] = phi
    out["edge_n"] = edge_n
    return out


def fall_margin():
    """손을 떼면(캠이 놓으면) 막대가 제 무게로 확실히 떨어지는지. 막대가 두 안내 꼬치(간격 L)의 홈 벽에 기대 내려가는 막대는,
    무게가 놓인 줄이 벽이 닿은 줄에서 e 만큼 벗어나면 e 가 L/(2·마찰) 보다 클 때만 끼어요(쐐기 끼임). 그 한계와 실제 e 의 비를 재요.
    e = 무게중심이 꼬치 줄에서 벗어난 거리(실제 입체) + 꼬치 반지름 + 꼬치 놀음 + 홈 놀음"""
    m = rod_mass()
    cx = m["com"][0]
    L = GUIDE_XY[1][1] - GUIDE_XY[0][1]
    e = abs(cx) + K.SKEWER_D / 2 + PLAY + (K.TURN_D - K.SKEWER_D) / 2
    res = {mu: dict(limit=L / (2 * mu), ratio=L / (2 * mu) / e) for mu in MU_LIST}
    res["e"] = e
    res["L"] = L
    res["cx"] = abs(cx)
    return res


# ═════════════════ 꼬치 놀음 ±0.3 mm ═════════════════
def play_cases():
    """캠 축(가로·세로 ±0.3)·막대 가로(안내 꼬치 ±0.3 + 홈 놀음 0.2 = ±0.5)·모루 높이(±0.3)가 어긋난 16가지 조합에서
    캠 두 바퀴 흉내(1초에 한 바퀴): 모루를 친 횟수·가장 높이 오른 높이·떨어지다 캠에 걸린 횟수, 반 바퀴 중 쉬는 각"""
    rp = PLAY + (K.TURN_D - K.SKEWER_D) / 2
    out = []
    for dx in (-PLAY, PLAY):
        for dy in (-PLAY, PLAY):
            for rdx in (-rp, rp):
                for adj in (-PLAY, PLAY):
                    s = simulate(1.0, revs=2.0, dt=2.0e-4, dx=dx, dy=dy, rdx=rdx, adj=adj)
                    tb = [support(math.radians(i * 1.0), dx, dy, BX0 + rdx, BX1 + rdx, YB + adj) for i in range(180)]
                    rest = [v < 1e-6 for v in tb] * 2
                    cur = best = 0
                    for r_ in rest:
                        cur = cur + 1 if r_ else 0
                        best = max(best, cur)
                    out.append(dict(c=(dx, dy), r=rdx, a=adj, n=s["n"], maxL=s["maxL"], grazes=s["grazes"], rest=min(best, 180), peak=max(tb)))
    return out


# ═════════════════ 겹침(입체) ═════════════════
def _vol(a, b):
    return (a ^ b).volume()


def _lift_at(th_deg, dx=0.0, dy=0.0, rdx=0.0):
    return support(math.radians(th_deg), dx, dy, BX0 + rdx, BX1 + rdx)


def overlaps():
    """캠 한 바퀴 여러 자세에서 부품 쌍마다 따로 겹친 부피(세제곱 밀리미터)를 잰다. 막대는 캠이 받친 높이보다 0.02 mm 위에 얹어 놓음"""
    st = statics()
    bad, worst, n = [], 0.0, 0
    th_list = sorted(set(range(0, 360, 15)) | {14, 15, 16, 76, 77, 78, 79, 80, 81, 96, 97, 98, 99, 100, 194, 196, 256, 257, 258, 259, 260, 261})
    for th in th_list:
        lf = _lift_at(th)
        lf = lf + 0.02 if lf > 0 else 0.0
        cs, hd, rd = cam_solid(th), handle_solid(th), rod_solid(lf)
        pairs = [("막대", "캠", rd, cs), ("막대", "손잡이 꼬치", rd, hd), ("캠", "손잡이 꼬치", cs, hd)]
        pairs += [("막대", nm, rd, sm) for nm, sm in st]
        pairs += [("캠", nm, cs, sm) for nm, sm in st]
        pairs += [("손잡이 꼬치", nm, hd, sm) for nm, sm in st]
        for a, b, ma, mb in pairs:
            v = _vol(ma, mb)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{a} 대 {b}({th}도) {v:.2f}")
    # 막대를 홈이 허락하는 가장 높은 데까지 든 자세(홈 끝이 꼬치에 안 닿는지) — 캠 없이
    for lf in (0.0, LIFT_ALLOW - 0.2):
        rd = rod_solid(lf)
        for nm, sm in st:
            v = _vol(rd, sm)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"막대(들림 {lf:.1f}) 대 {nm} {v:.2f}")
    return bad, worst, n


def play_overlaps():
    """꼬치 놀음: 캠 축 ±0.3(가로·세로)과 막대 ±0.5(가로)가 어긋나도 캠·막대·손잡이 꼬치가 안 겹치는지(캠 판이 막대 돌기 높이에 닿게 얹음)"""
    rp = PLAY + (K.TURN_D - K.SKEWER_D) / 2
    bad, worst, n = [], 0.0, 0
    ths = list(range(0, 180, 10)) + [78, 79, 80]
    for dx in (-PLAY, PLAY):
        for dy in (-PLAY, PLAY):
            for rdx in (-rp, rp):
                for th in ths:
                    lf = _lift_at(th, dx, dy, rdx)
                    lf = lf + 0.02 if lf > 0 else 0.0
                    cs, rd = cam_solid(th, dx, dy), rod_solid(lf, rdx)
                    v = _vol(cs, rd)
                    n += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"막대 대 캠(축 {dx:+.1f},{dy:+.1f} 막대 {rdx:+.1f} {th}도) {v:.2f}")
    return bad, worst, n


def clear_other():
    """캠(손잡이 팔 포함)이 도는 동안 모루·안내 꼬치·고리에서 가장 가까운 거리(평면 위 모양과 앞뒤 높이로 잼)"""
    cp = unary_union([cam_plan(), arm_plan()])
    others = [("모루", anv_plan(), 0.0, ANV_T)]
    for h, (x, y) in zip(GUIDE_HOLES, GUIDE_XY):
        others.append((f"안내 꼬치 {h}", Point(x, y).buffer(K.RING_OD / 2), GRING_D, GUIDE_SK_END))
    best = (1e9, "")
    for th in range(0, 360, 5):
        g = affinity.translate(affinity.rotate(cp, -th, origin=(0, 0)), *CAM_AX)
        for nm, og, z0, z1 in others:
            dz = max(z0 - ARM_D1, CAM_D0 - z1, 0.0)
            d = math.hypot(g.distance(og), dz)
            if d < best[0]:
                best = (d, nm)
    return best


# ═════════════════ 조립 순서(입체 경로) ═════════════════
TH_ASM = 150.0           # 캠을 끼울 때 자세(쉬는 구간 한가운데)


def sweep_rod():
    """막대를 앞에서 안내 꼬치 둘에 끼워 뒤로 밀어 넣을 때(고리 아직 없음, 캠 꼬치·캠도 아직 없음) 모루·꼬치에 걸리는지.
    막대는 모루에서 0.5 mm 들고 들어와요"""
    st = statics(skip=("안내 고리 I6", "안내 고리 I13", "캠 꼬치", "캠 뒤 고리", "캠 앞 고리"))
    worst, where = 0.0, ""
    for dz in range(0, 61, 2):
        rd = rod_solid(0.5, dz=float(dz))
        for nm, sm in st:
            v = _vol(rd, sm)
            if v > worst:
                worst, where = v, f"{nm}(뒤판에서 {ROD_D0 + dz:.0f} mm 앞에서)"
    return worst, where


def sweep_cam():
    """캠을 앞에서 캠 꼬치에 끼워 뒤로 밀어 넣을 때(막대·안내 고리·모루·캠 뒤 고리는 이미 있음, 캠 앞 고리·손잡이 꼬치는 아직 없음) 막대 돌기·고리에 걸리는지"""
    st = statics(skip=("캠 앞 고리",))
    rd = rod_solid(0.0)
    worst, where = 0.0, ""
    for dz in range(0, 41, 2):
        cs = cam_solid(TH_ASM, dz=float(dz))
        for nm, sm in st + [("막대", rd)]:
            v = _vol(cs, sm)
            if v > worst:
                worst, where = v, f"{nm}(캠 뒷면이 d {CAM_D0 + dz:.0f} 에서)"
    return worst, where


def sweep_handle():
    """손잡이 꼬치를 앞에서 팔 끝 구멍에 끼워 넣을 때 캠(구멍)·막대 말고 걸리는 것이 없는지"""
    st = statics()
    rd = rod_solid(0.0)
    cs = cam_solid(TH_ASM)
    hx, hy = rot_pt(hand_xy(), -TH_ASM)
    worst, where = 0.0, ""
    for dz in range(0, 41, 2):
        hs = _cyl(K.SKEWER_D / 2, CAM_D1, HANDLE_END, 32).translate((CAM_AX[0] + hx, CAM_AX[1] + hy, float(dz)))
        for nm, sm in st + [("막대", rd), ("캠", cs)]:
            if nm == "캠" and dz == 0:
                continue                                    # 제자리에서는 구멍 속(꼭 낌)
            v = _vol(hs, sm)
            if v > worst:
                worst, where = v, f"{nm}(꼬치가 앞 {dz} mm 에서)"
    return worst, where


# ═════════════════ 손잡이 손가락 자리 ═════════════════
def finger_space():
    """손으로 쥐는 꼬치 끝 GRIP mm 와 다른 것(뒤판·바닥판·막대·모루·고리·꼬치) 사이 가장 가까운 거리(mm). 앞뒤 틈과 모양 틈을 합쳐 재요"""
    d0, d1 = HANDLE_END - GRIP, HANDLE_END
    r = K.SKEWER_D / 2
    best = [1e9, ""]

    def upd(v, nm):
        if v < best[0]:
            best[:] = [v, nm]

    upd(d0 - 0.0, "뒤판 앞면")
    st_geo = [("모루", anv_plan(), 0.0, ANV_T),
              ("캠 꼬치 끝", Point(*CAM_AX).buffer(r), -8.0, CAM_SK_END),
              ("캠 앞 고리", Point(*CAM_AX).buffer(K.RING_OD / 2), CAM_RING_D, CAM_RING_D + 2.0)]
    for h, (x, y) in zip(GUIDE_HOLES, GUIDE_XY):
        st_geo.append((f"안내 꼬치 {h} 끝", Point(x, y).buffer(K.RING_OD / 2), GRING_D, GUIDE_SK_END))
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        st_geo.append((f"모루 꼬치 {h} 끝", Point(x, y).buffer(K.RING_OD / 2), ANV_RING_D, ANV_SK_END))
    rp = rod_plan()
    for c in range(0, 360, 10):
        hxy = rot_pt(hand_xy(), -c)
        hp = Point(CAM_AX[0] + hxy[0], CAM_AX[1] + hxy[1]).buffer(r)
        upd(hp.bounds[1] - BASE_TOP, "바닥판 윗면")
        for lf in (0.0, 8.0, LIFT_ALLOW - 1.0):
            rg = affinity.translate(rp, XR, ANV_TOP + lf)
            for nm, g, z0, z1 in st_geo + [("막대", rg, ROD_D0, ROD_D1 + STUD_ZF)]:
                dz = max(z0 - d1, d0 - z1, 0.0)
                upd(math.hypot(hp.distance(g), dz), nm)
    return tuple(best)


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="캠은 돌면서 다른 부품을 밀어 움직이게 하는 모양 바퀴예요. 이 캠에는 굽은 팔이 둘 있어요(반대쪽으로 하나씩). 캠 축을 시계 방향으로 계속 돌리면 팔의 윗면이 "
              "막대 앞으로 튀어나온 돌기의 밑면을 받쳐 올려요. 팔의 윗면은 인벌류트(실을 감은 원통에서 실을 풀 때 실 끝이 그리는 곡선)라서, "
              "막대는 같은 빠르기로 쭉 올라가요. 팔 끝이 돌기를 지나치면 받침이 사라져서 막대는 제 무게로 뚝 떨어지고, 아래 끝의 무거운 머리가 모루(두드리는 받침)를 쳐요. "
              "곡식이나 광석을 찧는 방아와 같은 원리예요. 팔이 둘이라서 캠이 한 바퀴 돌 때 막대가 두 번 떨어져요. "
              "072번 틸트 해머는 한쪽 끝을 축으로 시소처럼 돌며 망치가 호를 그리지만, 이 장치는 막대가 곧게 선 채 위아래로만 움직이고 머리가 곧장 내려와 쳐요.",
    steps=[
        "꼬치를 표대로 잘라요. 40 mm 1개(손잡이), 35 mm 1개(캠 축), 25 mm 2개(모루 걸이), 20 mm 2개(막대 안내)예요. 자른 끝은 사포로 매끈하게 다듬어요. "
        "뒤판은 똑바로 세워 놓아요. 막대가 제 무게로 떨어져야 하니까 바닥판이 아래에 있어야 해요.",
        f"모루부터 달아요. {ANV_HOLES[0]}·{ANV_HOLES[1]} 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {ANV_SK_END:g} mm 나오게 해요. 모루의 구멍 둘을 꼬치에 끼워 "
        "바닥판 위에 얹고 뒤판에 딱 붙인 뒤, 꼬치 끝마다 얇은 고리(2 mm)를 끼워요.",
        f"{GUIDE_HOLES[0]}·{GUIDE_HOLES[1]} 구멍에 20 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {GUIDE_SK_END:g} mm 나오게 해요. 막대를 곧게 잡아 주는 안내 꼬치예요.",
        "막대를 앞에서 두 안내 꼬치에 끼워요. 막대의 긴 홈 둘이 꼬치를 꿰고, 돌기는 앞으로 나오게 해요. 막대를 뒤판 쪽으로 밀어 넣으면 아래 끝의 머리가 모루 위에 앉아요. "
        "꼬치 끝마다 얇은 고리를 끼워 막대가 빠지지 않게 해요. 막대를 손으로 들었다 놓아 봐요. 홈을 따라 부드럽게 오르내리고, 놓으면 제 무게로 모루까지 내려와야 해요.",
        f"{CAM_H} 구멍에 35 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {CAM_SK_END:g} mm 나오게 해요. 이 꼬치가 캠 축이에요. 뒤판에 닿게 두꺼운 고리(4 mm) 두 개를 끼워요.",
        "캠을 앞에서 꼬치에 끼워 뒤 고리에 닿게 해요. 손잡이 팔이 오른쪽 위를 보게 돌려 놓고 끼워요(그러면 팔 둘이 막대 돌기를 비껴가요). 캠 판이 막대 돌기와 같은 높이에 와야 해요. "
        "꼬치 끝에 얇은 고리를 끼워 빠지지 않게 해요. 캠이 가볍게 돌아야 해요.",
        f"캠 손잡이 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 구멍 끝까지(깊이 9 mm) 꼭 끼워요. 이 꼬치가 손잡이예요. 손잡이 끝은 뒤판에서 {HANDLE_END:g} mm 나와요.",
        "손잡이를 잡고 캠을 앞에서 보아 시계 방향으로만 천천히 돌려요. 팔이 돌기를 밀어 올리면 막대가 올라가고, 팔 끝이 지나가면 막대가 떨어져 모루를 탁 쳐요. 한 바퀴에 두 번이에요. 막대 머리 아래에 손가락을 두지 마요. "
        "반대로 돌리면 팔 뒤쪽이 돌기 모서리에 걸려 안 돌아가요. 억지로 돌리지 마요.",
    ],
    ask=["캠을 한 바퀴 돌리면 막대는 몇 번 떨어질까요? 팔이 셋이라면 몇 번일까요? 막대가 올라가는 동안 빠르기는 변할까요, 일정할까요? 인벌류트 모양이 어떤 도움이 될까요?",
         "캠을 아주 빨리 돌리면 막대가 모루에 닿기도 전에 다음 팔이 또 밀어 올려요. 왜 그럴까요? 막대가 떨어지는 데도 시간이 걸려요. 그리고 캠을 반대로 돌리면 왜 걸릴까요?"],
    simplify=[
        "캠은 책 그림의 치수를 1.5배로 키웠어요(기초원 10 mm 에서 15 mm, 팔 끝 16 mm 에서 24 mm, 가운데 둥근 통 5 mm 에서 7.5 mm). 모델 크기로는 허브와 팔 살이 2 mm 가 안 돼서 뽑을 수 없어요. "
        "돌기 높이와 모양도 같은 비로 키웠어요. 가장 높이 올라가는 높이는 책의 11.1 mm 에서 16.4 mm 가 됐어요.",
        "책의 그림은 팔 끝이 칼날처럼 뾰족해요. 여기서는 끝을 반지름 1 mm 로 둥글게 깎아 가장 얇은 곳도 2 mm 가 되게 했어요. 올라가는 곡선은 책 그대로예요.",
        f"캠 축은 가장 가까운 구멍 {CAM_H} 로 옮겼어요(책의 자리에서 가로로 {math.hypot(CAM_AX[0] - MODEL_CAM[0], CAM_AX[1] - MODEL_CAM[1]):.1f} mm). 막대는 구멍 I 줄 위에 세웠고, "
        "캠이 닿는 돌기는 그에 맞춰 옆으로 길게 내서 팔이 닿는 세로선(축에서 15 mm 왼쪽)이 돌기 밑면 안에 오게 했어요.",
        "책의 기둥 틀과 안내 팔(막대를 네모 구멍으로 감싸는 팔) 대신, 꼬치 둘이 막대의 긴 홈을 꿰어 막대를 곧게 잡아요. 틀로 감싸면 돌기가 달린 막대를 끼울 수 없고, "
        "홈과 꼬치는 앞에서 쉽게 끼워요. 막대 가로는 책의 5.5 mm 에서 14 mm 로 넓혔어요(홈 둘레 살 2 mm 이상). 두 꼬치 사이는 70 mm 예요.",
        "책의 찧는 머리(쇳덩이)는 출력한 사다리꼴 머리(아래 34 mm, 두께 12 mm)로 만들었어요. 막대와 한 몸이고, 무게는 속을 20퍼센트 채울 때 약 9 g 이에요. "
        "제 무게로 확실히 떨어지는지 계산해서 100원 동전은 달지 않았어요.",
        "모루는 책에도 있던 부품이에요. 여기서는 꼬치 둘로 뒤판에 걸고 바닥판 위에 얹어요. 책에 없던 손잡이(팔과 꼬치)는 캠과 한 몸으로 뽑아서 꼬치에 힘이 걸리지 않아요.",
    ],
    note="세 부품 모두 납작하게 눕혀 뽑아요(받침 필요 없음). 막대와 모루는 때리는 힘이 납작한 면 안쪽으로 걸려서 층이 갈라지지 않아요. "
         "캠은 팔 판이 바닥, 손잡이 팔이 위예요(팔 끝이 판 밖으로 1.8 mm 만 나와서 받침 없이 뽑혀요). 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
def _cam_geom(th):
    return affinity.translate(affinity.rotate(cam_plan(), -th, origin=(0, 0)), *CAM_AX)


def _arm_geom(th):
    return affinity.translate(affinity.rotate(arm_plan(), -th, origin=(0, 0)), *CAM_AX)


def _rod_geom(lift=0.0):
    """막대를 앞에서 본 모양(머리·막대·돌기 합침, 홈은 비움)"""
    x0, y0, x1, y1 = stud_box()
    g = unary_union([rod_plan(), box(x0, y0, x1, y1)])
    return affinity.translate(g, XR, ANV_TOP + lift)


def _stud_geom(lift=0.0):
    x0, y0, x1, y1 = stud_box()
    return affinity.translate(box(x0, y0, x1, y1), XR, ANV_TOP + lift)


def _hand_pt(th):
    hx, hy = rot_pt(hand_xy(), -th)
    return Point(CAM_AX[0] + hx, CAM_AX[1] + hy)


TH_FIG = 60.0            # 조립 그림의 캠 자세(팔이 돌기를 받쳐 올리는 중)


def draw():
    C = K.D.C
    ms = motion_stats()
    peak = ms["peak"]
    lf = support(math.radians(TH_FIG))
    # ───── 조립 그림 ─────
    f = K.Fig(920, 800)
    f.at(300, 718, 3.55)
    f.text(20, 28, f"{NO:03d} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("E", "O"), rows=(1, 15))
    f.path(anv_plan(), "#cbd5e1", "#475569", 1.4, 1.0)                                   # 모루는 막대와 구별되게 회청색(출력 부품)
    f.path(_rod_geom(0.0), "none", C["part_s"], 1.0, 1.0, "5 3")                          # 쉴 때 막대(점선)
    f.printed(_rod_geom(lf), 0.92)
    f.path(_stud_geom(lf), "#fde7c8", C["part_s"], 1.2, 0.9)
    f.printed(_cam_geom(TH_FIG), 0.95)
    f.path(_arm_geom(TH_FIG), "#fde7c8", C["part_s"], 1.2, 0.8)
    hp = _hand_pt(TH_FIG)
    f.path(hp.buffer(K.SKEWER_D / 2 + 0.4, 32), "#c8a165", "#6b4f2a", 1.0)
    f.path(Point(*CAM_AX).buffer(RH, 64), "none", C["part_s"], 0.8, 1.0, "3 2")
    f.skewer_end(*CAM_AX, name=CAM_H, dy=-12.0)
    for h, (x, y) in zip(GUIDE_HOLES, GUIDE_XY):
        f.skewer_end(x, y, name=h, dy=(7.0 if y > 100 else -10.0))
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        f.skewer_end(x, y, name=h, dy=-8.0)
    f.arc_arrow(CAM_AX[0], CAM_AX[1], 31, 50, -8)
    rise = lf
    f.dimension(XR + 20, ANV_TOP, XR + 20, ANV_TOP + rise, "", (0, 0))
    f.text(XR + 21.5, ANV_TOP + rise / 2 - 1.5, f"{rise:.0f} mm 올라가요", "s", "start")
    f.label(XR - 14, ANV_TOP + lf + 6, -46, 30, "머리(무거운 부분)", "end")
    f.label(XR - 4, ROD_TOP + lf - 5, -31, 160, "막대", "end")
    f.label(XR, 130 + lf, -31, 134, "긴 홈(꼬치가 꿰어요)", "end")
    sx0, sy0, sx1, sy1 = stud_box()
    f.label(XR + (sx0 + sx1) / 2 + 1.0, ANV_TOP + sy1 + lf - 2.0, -27, 104, "돌기(팔이 밑을 받쳐요)", "end")
    f.label(CAM_AX[0] + 9.5, CAM_AX[1] - 10.5, 12, 66, "캠(굽은 팔 둘) + 손잡이 팔", "start")
    f.label(hp.x, hp.y, -4, 142, "손잡이 꼬치(앞으로 나옴)", "start")
    f.label(XR + 18, 14, 4, 6, "모루(회청색)", "start")
    K.notes(f, 730, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 주황 빗금 = 출력 부품, 회청색 = 모루(이것도 출력 부품). 점선 = 막대가 쉴 때 자리.",
        f"● 캠 축 {CAM_H}(35 mm), 막대 안내 {GUIDE_HOLES[0]}·{GUIDE_HOLES[1]}(20 mm 둘), 모루 걸이 {ANV_HOLES[0]}·{ANV_HOLES[1]}(25 mm 둘), 손잡이는 캠 팔 끝 구멍({HANDLE_LEN} mm).",
        "● 캠을 시계 방향(빨간 화살표)으로 돌려요. 한 바퀴에 막대가 두 번 떨어져요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 캠으로 들어 올리는 낙하 막대 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(900, 1010)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 3가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 막대(세로로 세워 그림, 원점 = 머리 밑면 가운데)
    g.at(165, 560, 3.55)
    g.printed(unary_union([rod_plan(), box(*stud_box())]), 1.0)
    g.path(box(*stud_box()), "#fde7c8", C["part_s"], 1.2, 0.9)
    g.dimension(-HEAD_W0 / 2, -4, HEAD_W0 / 2, -4, f"머리 아래 {HEAD_W0:g}", (0, 13))
    g.dimension(-ROD_W / 2, 66, ROD_W / 2, 66, f"{ROD_W:g}", (0, -5))
    g.dimension(HEAD_W0 / 2 + 29, 0, HEAD_W0 / 2 + 29, ROD_TOP - ANV_TOP, f"높이 {ROD_TOP - ANV_TOP:g}", (30, 0))
    lo, hi = slot_span(1)
    g.text(ROD_W / 2 + 4, hi - 12, f"긴 홈 폭 {K.TURN_D:g}", "s", "start")
    g.text(ROD_W / 2 + 4, hi - 18, f"길이 {_slot_len():.0f} (위·아래 둘)", "s", "start")
    sx0, sy0, sx1, sy1 = stud_box()
    g.text(sx1 + 3, (sy0 + sy1) / 2, f"돌기 가로 {sx1 - sx0:.1f}, 높이 {STUD_H:g}", "s", "start")
    g.text(sx1 + 3, (sy0 + sy1) / 2 - 5.5, f"(앞으로 {STUD_ZF:g} 나옴)", "s", "start")
    g.text(0, HEAD_H / 2 - 1.5, f"머리 두께 {HEAD_T:g}", "s")
    g.text(0, -HEAD_W0 / 2 * 0 - 22, f"막대 + 돌기 + 머리 — 1개 (막대 두께 {ROD_T:g})", "t")
    # 캠(원점 = 캠 축)
    g.at(640, 235, 4.6)
    g.printed(cam_plan().difference(K.turn_hole()), 1.0)
    g.path(arm_plan(), "#fde7c8", C["part_s"], 1.2, 0.85)
    hx0, hy0 = hand_xy()
    g.path(Point(hx0, hy0).buffer(K.FIT_D / 2, 32), "#ffffff", C["part_s"], 1.0)
    g.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", C["part_s"], 1.0)
    g.path(Point(0, 0).buffer(RB, 96).boundary.buffer(0.12), "#7c5a2e", "none", 0, 0.6)
    g.text(RB * 0.35, -RB - 1.0, f"기초원 반지름 {RB:g}", "s", "start")
    g.text(0, -RB - 7.0, f"팔 끝 반지름 {max(math.hypot(*p) for p in cam_pts()):.0f}", "s")
    g.text(hx0 - 6, hy0 - 8.5, f"손잡이 구멍 지름 {K.FIT_D:g}", "s", "end")
    g.text(0, -31, f"캠 — 1개 (판 {CAM_T:g} + 팔 {ARM_T:g})", "t")
    g.text(0, -36, "팔 판이 바닥, 손잡이 팔(연한 주황)이 위", "s")
    # 모루
    g.at(740 + 20 * 2.9, 610 + 17 * 2.9, 2.9)
    g.printed(anv_plan(), 1.0)
    g.dimension(XR - ANV_W / 2, BASE_TOP - 4, XR + ANV_W / 2, BASE_TOP - 4, f"{ANV_W:g}", (0, 13))
    g.dimension(XR + ANV_W / 2 + 3, BASE_TOP, XR + ANV_W / 2 + 3, ANV_TOP, f"{ANV_TOP - BASE_TOP:g}", (13, 4))
    g.text(XR, ANV_TOP + 4, f"모루 — 1개 (두께 {ANV_T:g})", "t")
    g.text(XR, ANV_TOP + 10, "윗면이 머리가 때리는 면", "s")
    g.text(XR, BASE_TOP - 15, f"꼬치 구멍 지름 {K.FIT_D:g} 둘(간격 20)", "s")
    # 표
    y0 = 850
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s['at'] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개. 공용 부품 000-ring2·000-ring4.",
        "살 것은 없어요(꼬치만 써요). 자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
    ])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 캠으로 들어 올리는 낙하 막대 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    th = TH_ASM
    cam_g = unary_union([_cam_geom(th), _arm_geom(th)])
    rod_g = _rod_geom(0.0)
    anv_g = anv_plan()
    hp = _hand_pt(th)
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="뒤판을 똑바로 세워 놓아요. 막대가 제 무게로 떨어지니까 바닥판이 아래에 있어야 해요. 꼬치를 표대로 잘라 둬요.",
             text=[(-30, 160, "바닥판이 아래")]),
        dict(cap=f"{ANV_HOLES[0]}·{ANV_HOLES[1]} 에 25 mm 꼬치를 꽂고(앞으로 {ANV_SK_END:g} mm) 모루를 끼워 뒤판에 붙여요. 꼬치 끝마다 얇은 고리를 끼워요.",
             new=[anv_g], sk=list(ANV_HOLES),
             stack=base + [("모루", ANV_T, "new"), ("", 0.3, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{GUIDE_HOLES[0]}·{GUIDE_HOLES[1]} 에 20 mm 꼬치를 꽂아요(앞으로 {GUIDE_SK_END:g} mm). 막대를 잡아 주는 안내 꼬치예요.",
             old=[anv_g], sk=list(GUIDE_HOLES), sk_old=list(ANV_HOLES),
             stack=base, stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="막대를 앞에서 두 안내 꼬치에 끼우고, 머리를 모루 위에 앉혀요. 꼬치 끝마다 얇은 고리를 끼워요. 돌기는 앞으로 나와요.",
             new=[rod_g], old=[anv_g], sk_old=list(ANV_HOLES) + list(GUIDE_HOLES),
             stack=base + [("", ROD_D0, "gap"), ("막대", ROD_T, "new"), ("", GRING_D - ROD_D1, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{CAM_H} 에 35 mm 꼬치를 꽂고(앞으로 {CAM_SK_END:g} mm), 뒤판에 닿게 두꺼운 고리(4 mm) 두 개를 끼워요.",
             old=[anv_g, rod_g], sk=[CAM_H], sk_old=list(ANV_HOLES) + list(GUIDE_HOLES),
             stack=base + [("고리4", 4, "ring"), ("고리4", 4, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="캠을 손잡이 팔이 오른쪽 위로 가게 끼우고, 꼬치 끝에 얇은 고리를 끼워요. 캠이 가볍게 도는지 봐요.",
             new=[cam_g], old=[anv_g, rod_g], sk_old=list(ANV_HOLES) + list(GUIDE_HOLES) + [CAM_H],
             stack=base + [("고리4", 4, "ring"), ("고리4", 4, "ring"), ("캠 판", CAM_T, "new"), ("팔", ARM_T, "new"), ("", 0.3, "gap"), ("고리2", 2, "ring")],
             stack_title="캠 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"캠 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 구멍 끝까지(깊이 9 mm) 꼭 끼워요. 이게 손잡이예요.",
             new=[hp.buffer(K.SKEWER_D / 2 + 0.4, 32)], old=[anv_g, rod_g, cam_g], sk_old=list(ANV_HOLES) + list(GUIDE_HOLES) + [CAM_H],
             text=[(hp.x - 4, hp.y + 8, "손잡이 꼬치")],
             stack=[("팔", ARM_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(cap="손잡이를 잡고 캠을 시계 방향으로만 천천히 돌려요. 막대가 올라갔다가 떨어져 모루를 쳐요. 반대로는 걸려요.",
             old=[anv_g, rod_g, cam_g], sk_old=list(ANV_HOLES) + list(GUIDE_HOLES) + [CAM_H],
             spin=[(CAM_AX[0], CAM_AX[1], 30, 95, 35)],
             arrows=[(XR + 20, ANV_TOP + 4, XR + 20, ANV_TOP + 22), (XR + 28, ANV_TOP + 24, XR + 28, ANV_TOP + 6)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 캠으로 들어 올리는 낙하 막대 — 만드는 순서", steps,
                        cols=("E", "O"), rows=(1, 15), turn=0, per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞) — 겹침 검사용 입체를 그대로 씀"""
    cx, cy = CAM_AX
    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="뒤판을 똑바로 세워 놓아요. 막대가 제 무게로 떨어지니까 바닥판이 아래에 있어야 해요. 꼬치를 표대로 잘라 둬요.", add=[]),
            dict(text=f"모루부터 달아요. {ANV_HOLES[0]}·{ANV_HOLES[1]} 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {ANV_SK_END:g} mm 나오게 해요. "
                      "모루를 두 꼬치에 끼워 바닥판 위에 얹고 뒤판에 붙인 뒤, 꼬치 끝마다 얇은 고리(2 mm)를 끼워요.",
                 add=[dict(kind="skewer", len=25, at=ANV_HOLES[0], solid=_sk(*ANV_XY[0], ANV_SK_END)),
                      dict(kind="skewer", len=25, at=ANV_HOLES[1], solid=_sk(*ANV_XY[1], ANV_SK_END)),
                      dict(kind="print", file="085-anvil.stl", solid=anvil_solid()),
                      dict(kind="ring", t=2, solid=_ring(*ANV_XY[0], ANV_RING_D, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*ANV_XY[1], ANV_RING_D, 2.0))]),
            dict(text=f"{GUIDE_HOLES[0]}·{GUIDE_HOLES[1]} 구멍에 20 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {GUIDE_SK_END:g} mm 나오게 해요. 막대를 곧게 잡아 주는 안내 꼬치예요.",
                 add=[dict(kind="skewer", len=20, at=GUIDE_HOLES[0], solid=_sk(*GUIDE_XY[0], GUIDE_SK_END)),
                      dict(kind="skewer", len=20, at=GUIDE_HOLES[1], solid=_sk(*GUIDE_XY[1], GUIDE_SK_END))]),
            dict(text="막대를 앞에서 두 안내 꼬치에 끼워요. 긴 홈이 꼬치를 꿰고 돌기는 앞으로 나와요. 뒤판 쪽으로 밀어 넣어 머리를 모루 위에 앉히고, "
                      "꼬치 끝마다 얇은 고리를 끼워요. 막대를 들었다 놓으면 제 무게로 모루까지 내려와야 해요.",
                 add=[dict(kind="print", file="085-rod.stl", solid=rod_solid(0.0)),
                      dict(kind="ring", t=2, solid=_ring(*GUIDE_XY[0], GRING_D, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*GUIDE_XY[1], GRING_D, 2.0))]),
            dict(text=f"{CAM_H} 구멍에 35 mm 꼬치를 뒤에서 꼭 끼워 앞으로 {CAM_SK_END:g} mm 나오게 해요. 이 꼬치가 캠 축이에요. 뒤판에 닿게 두꺼운 고리(4 mm) 두 개를 끼워요.",
                 add=[dict(kind="skewer", len=35, at=CAM_H, solid=_sk(cx, cy, CAM_SK_END)),
                      dict(kind="ring", t=4, solid=_ring(cx, cy, 0.0, 4.0)),
                      dict(kind="ring", t=4, solid=_ring(cx, cy, 4.0, 4.0))]),
            dict(text="캠을 손잡이 팔이 오른쪽 위를 보게 해서 꼬치에 끼우고, 뒤 고리에 닿게 밀어요. 꼬치 끝에 얇은 고리를 끼워 빠지지 않게 해요. 캠이 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="085-cam.stl", solid=cam_solid(TH_ASM)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, CAM_RING_D, 2.0))]),
            dict(text=f"캠 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 구멍 끝까지(깊이 9 mm) 꼭 끼워요. 이 꼬치가 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=handle_solid(TH_ASM))]),
            dict(text="손잡이를 잡고 캠을 앞에서 보아 시계 방향으로만 천천히 돌려요. 막대 머리 아래에 손가락을 두지 마요. 팔이 돌기를 밀어 올리면 막대가 올라가고, 팔이 지나가면 막대가 떨어져 모루를 쳐요. "
                      "한 바퀴에 두 번이에요. 반대로는 돌리지 마요. 팔 뒤쪽이 돌기에 걸려요.", add=[]),
        ])


# ═════════════════ 검사 ═════════════════
def _bb(p):
    b = p["make"]().bounding_box()
    return b


def check():
    rows = []
    ms = motion_stats()
    peak = ms["peak"]
    # 구멍 자리
    pts = [(CAM_H, CAM_AX)] + list(zip(GUIDE_HOLES, GUIDE_XY)) + list(zip(ANV_HOLES, ANV_XY))
    ok = all(K.name_of(*xy) == nm for nm, xy in pts)
    dc = math.hypot(CAM_AX[0] - MODEL_CAM[0], CAM_AX[1] - MODEL_CAM[1])
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(캠 {CAM_H}, 안내 {GUIDE_HOLES[0]}·{GUIDE_HOLES[1]}, 모루 {ANV_HOLES[0]}·{ANV_HOLES[1]})", ok,
                      f"캠 축은 책의 자리에서 가로로 {dc:.1f} mm 옮김. 막대는 구멍 I 줄 위, 두 안내 꼬치 사이 {GUIDE_XY[1][1] - GUIDE_XY[0][1]:g} mm"))
    # 꼬치 길이
    need = [(35, K.BOARD_T + CAM_SK_END + 2), (20, K.BOARD_T + GUIDE_SK_END + 2), (25, K.BOARD_T + ANV_SK_END + 2)]
    fits = all(l >= n - 1e-9 for l, n in need)
    out_len = max(CAM_SK_END, GUIDE_SK_END, ANV_SK_END)
    rows.append(K.row("꼬치가 모자라지 않고 밖으로 60 mm 이내(5 mm 단위 길이, 10 mm 꼬치 없음)",
                      fits and out_len <= 60 and all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS),
                      f"캠 35(앞 {CAM_SK_END:g}), 안내 20(앞 {GUIDE_SK_END:g}), 모루 25(앞 {ANV_SK_END:g}), 손잡이 {HANDLE_LEN}(끝은 뒤판 앞 {HANDLE_END:g})"))
    # 윤곽으로 잰 들림
    rows.append(K.row("실제 윤곽을 돌려 잰 들림: 가장 들린 높이 14 mm 이상(책의 11 mm 의 1.5배 근처), 올리는 동안 같은 빠르기(인벌류트)",
                      peak >= 14.0 and abs(ms["slope"] - RB) < 0.3 and ms["dev"] < 0.1,
                      f"가장 들린 높이 {peak:.1f} mm(캠 {ms['peak_th']:.0f}도), 올리는 빠르기 캠 1라디안당 {ms['slope']:.2f} mm(기초원 반지름 {RB:g}), 곧은 선에서 어긋남 {ms['dev']:.3f} mm"))
    rows.append(K.row("반 바퀴마다 쉬는 구간 90도 이상(막대가 모루에 앉아 기다림)", ms["rest_deg"] >= 90.0,
                      f"쉬는 구간 {ms['rest_deg']:.0f}도, 올리기 시작 {ms['lift_start']:.1f}도, 떨어지기 시작 {ms['cliff']:.1f}도"))
    # 두 번 떨어짐
    s05, s10, s20 = simulate(0.5), simulate(1.0), simulate(2.0)
    v_hit = [h[1] for h in s10["hits"]]
    rows.append(K.row("캠을 두 바퀴 돌리면 막대가 모루를 정확히 4번 침(한 바퀴에 두 번), 캠에 걸려 덜 떨어지는 일 없음",
                      all(s["n"] == 4 and s["grazes"] == 0 for s in (s05, s10, s20)),
                      f"2초에 한 바퀴 {s05['n']}번, 1초에 한 바퀴 {s10['n']}번, 0.5초에 한 바퀴 {s20['n']}번. 친 때 캠 각 "
                      + ", ".join(f"{h[0]:.0f}도" for h in s10["hits"]) + f". 치는 속도 초당 {min(v_hit) / 1000:.2f} 미터, 오른 높이 {s10['maxL']:.1f} mm"))
    # 무게·마찰
    m = rod_mass()
    fm = fall_margin()
    js = jam_stats()
    rows.append(K.row("제 무게로 확실히 떨어짐(실제 무게중심): 꼬치 둘 사이 쐐기 끼임 한계가 실제 어긋남의 5배 이상, 마찰 계수 0.3 과 0.5 모두",
                      all(fm[mu]["ratio"] >= 5.0 for mu in MU_LIST),
                      f"막대 무게 약 {m['g']:.1f} g(속 55퍼센트 채움), 무게중심이 꼬치 줄에서 가로로 {fm['cx']:.2f} mm 벗어남. 꼬치 놀음과 홈 놀음까지 더한 어긋남 {fm['e']:.1f} mm, "
                      f"꼬치 간격 {fm['L']:g} mm 라서 끼임 한계 {fm[0.3]['limit']:.0f} mm(마찰 0.3)·{fm[0.5]['limit']:.0f} mm(마찰 0.5) = 어긋남의 {fm[0.3]['ratio']:.0f}배·{fm[0.5]['ratio']:.0f}배. "
                      f"그래서 머리에 100원 동전을 달지 않아도 돼요"))
    rows.append(K.row("올리는 동안 걸리지 않음: 돌기 밑면이 평평해 미는 각(압력각)이 0도, 모서리에 닿는 자리는 마찰 0.3·0.5 로 힘 균형을 풀어 필요한 힘이 무게의 4배 이하",
                      all(math.isfinite(js[mu]["worst"]) and js[mu]["worst"] <= 4.0 for mu in MU_LIST) and js[0.3]["n"] >= 500,
                      f"올리는 동안 {js[0.3]['n']}곳을 재어 필요한 미는 힘이 막대 무게의 최대 {js[0.3]['worst']:.1f}배(마찰 0.3)·{js[0.5]['worst']:.1f}배(마찰 0.5). "
                      f"밑면이 평평한 돌기라서 거의 모든 곳에서 밀림이 수직(0도)이고, 팔 끝 모서리에 닿는 {js['edge_n']}곳만 윤곽 경사 최대 {js['phi']:.0f}도(그래도 힘 균형이 풀려 걸리지 않음: 이때 닿은 면이 막대를 왼쪽 위로 미는데, 캠 면이 돌기 밑을 오른쪽 위로 스치며 끄는 마찰이 막대를 올리는 쪽으로 거들어요). 손잡이를 미는 힘 최대 약 {max(js[0.3]['hand'], js[0.5]['hand']) / G_ACC / 1000:.0f} 그램 무게"))
    rv = reverse_jam()
    rl = reverse_load()
    rows.append(K.row("반대(반시계)로 돌리면 걸림: 팔 뒤쪽이 돌기 모서리에 닿아 막대를 아래·옆으로 밀어 막대가 안 올라감(안내 글에 시계 방향으로만이라고 적음), 억지로 돌려도 안 부러짐",
                      rv["ny"] < -0.3 and rv["deg"] > 60.0 and rl["arm"] < 15.0 and rl["stud"] < 15.0,
                      f"반시계로 {rv['deg']:.0f}도 돌리면 팔 뒤쪽이 돌기에 닿고 미는 방향이 가로 {rv['nx']:+.2f}, 세로 {rv['ny']:+.2f}(아래쪽)라서 막대는 모루와 홈에 막혀 못 올라가요. "
                      f"힘센 손으로 손잡이를 억지로 밀면(약 {HAND_PUSH / 9.81:.0f} 킬로그램 무게) 걸리는 곳은 축에서 {rl['rc']:.0f} mm 라서 팔 끝(살 2 mm)이 아니라 팔이 굵은 뿌리 쪽이에요. "
                      f"그곳에 걸리는 힘은 약 {rl['F'] / 9.81:.1f} 킬로그램 무게, 팔의 가장 가는 곳이 받는 부담은 출력 재료가 견디는 한도(15로 잡음)의 {100 * rl['arm'] / 15.0:.0f}퍼센트, "
                      f"돌기 뿌리는 {100 * rl['stud'] / 15.0:.0f}퍼센트예요"))
    # 겹침
    bad, worst, n = overlaps()
    rows.append(K.row("부품끼리 겹침 0(캠 여러 자세, 쌍마다 따로: 막대·캠·손잡이 꼬치·모루·꼬치·고리, 겹친 부피 각 0.01 이하)", not bad,
                      "; ".join(bad[:6]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.5f}(막대는 캠이 받친 높이 위 0.02 mm 에 놓음, 홈 끝까지 든 자세도 잼)"))
    pb, pw, pn = play_overlaps()
    rows.append(K.row("꼬치 놀음 ±0.3 mm 로 캠 축이 어긋나고 막대가 옆으로 ±0.5 mm 벗어나도 막대·캠 겹침 0", not pb,
                      "; ".join(pb[:4]) if pb else f"{pn}가지 자세에서 겹친 부피 최대 {pw:.5f}"))
    co, coname = clear_other()
    rows.append(K.row("캠 팔이 도는 동안 모루·안내 꼬치·고리에서 1.5 mm 이상 떨어짐", co >= 1.5, f"가장 가까운 곳 {co:.1f} mm({coname})"))
    cases = play_cases()
    rows.append(K.row("꼬치 놀음 ±0.3 mm(캠 축 가로·세로, 막대 가로, 모루 높이: 16가지 조합)에서도 두 바퀴에 4번 치고 쉼 90도 이상",
                      all(c["n"] == 4 and c["grazes"] == 0 and c["rest"] >= 90 and c["peak"] >= 13.0 for c in cases),
                      f"치는 횟수 {min(c['n'] for c in cases)}~{max(c['n'] for c in cases)}, 쉼 {min(c['rest'] for c in cases)}~{max(c['rest'] for c in cases)}도, "
                      f"오른 높이 {min(c['maxL'] for c in cases):.1f}~{max(c['maxL'] for c in cases):.1f} mm"))
    # 조립 순서
    w1, wh1 = sweep_rod()
    rows.append(K.row("조립 순서: 막대를 앞에서 안내 꼬치에 끼워 뒤로 밀어 넣는 길에 모루·꼬치가 안 걸림", w1 < 0.01, "걸림 없음" if w1 < 0.01 else f"{wh1} {w1:.2f}"))
    w2, wh2 = sweep_cam()
    rows.append(K.row("조립 순서: 캠을 앞에서 꼬치에 끼워 뒤 고리까지 미는 길에 막대 돌기·고리가 안 걸림", w2 < 0.01, "걸림 없음" if w2 < 0.01 else f"{wh2} {w2:.2f}"))
    w3, wh3 = sweep_handle()
    rows.append(K.row("조립 순서: 손잡이 꼬치를 앞에서 팔 끝 구멍에 끼우는 길이 비어 있음(맨 마지막)", w3 < 0.01, "걸림 없음" if w3 < 0.01 else f"{wh3} {w3:.2f}"))
    order = ROD_D1 <= GRING_D and CAM_D0 >= 8.0 and CAM_D1 <= CAM_RING_D and HANDLE_END > max(CAM_SK_END, CAM_RING_D + 2.0)
    rows.append(K.row("조립 순서와 쌓임: 막대 뒤쪽에서 뒤 고리 두 개, 캠, 앞 고리 차례, 손잡이 끝이 가장 앞", order,
                      f"뒤판에서 앞으로 잰 거리: 막대 {ROD_D0:g}~{ROD_D1:g}, 안내 고리 {GRING_D:g}부터, 뒤 고리 0~8, 캠 {CAM_D0:g}~{ARM_D1:g}, 앞 고리 {CAM_RING_D:g}부터, 손잡이 꼬치 끝 {HANDLE_END:g}"))
    # 손잡이
    fs, fs_name = finger_space()
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝은 뒤판에서 60 mm 이내, 맨 앞",
                      HAND_R >= 18.0 and ARM_T >= 8.0 and HANDLE_END <= 60.0 and HANDLE_END > max(CAM_SK_END, CAM_RING_D + 2.0),
                      f"축에서 {HAND_R:g} mm, 물림 {ARM_T:g} mm, 끝은 뒤판 앞 {HANDLE_END:g} mm"))
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {GRIP:g} mm 와 뒤판·바닥판·다른 부품 사이 12 mm 이상(한 바퀴 내내, 막대를 든 자세도)", fs >= 12.0,
                      f"가장 가까운 곳 {fs:.1f} mm({fs_name})"))
    rows.append(K.row("손잡이 꼬치는 힘을 전하지 않음: 캠과 한 몸인 팔 구멍에 꼭 끼워 손으로 돌릴 때 꼬치가 받는 굽힘이 작음(받침 팔 길이 짧음)",
                      HAND_R <= 20.0 and js[0.5]["hand"] <= 1.0,
                      f"돌림팔 {HAND_R:g} mm, 올릴 때 손잡이를 미는 힘 최대 약 {js[0.5]['hand'] / G_ACC / 1000:.0f} 그램 무게. 세워 뽑는 축이 없어서 서서 뽑는 축의 굽힘 검사는 해당 없음"))
    # 살
    hx, hy = hand_xy()
    cp, rp, ap = cam_plan().difference(K.turn_hole()), rod_plan(), anv_plan()
    sx0, sy0, sx1, sy1 = stud_box()
    walls = {"캠 축 구멍~허브 가장자리": RH - K.TURN_D / 2,
             "손잡이 구멍~팔 가장자리": ARM_W / 2 - K.FIT_D / 2,
             "막대 홈~막대 옆면": ROD_W / 2 - K.TURN_D / 2,
             "돌기 높이": STUD_H,
             "모루: 구멍~가장자리": min(ANV_XY[0][0] - (XR - ANV_W / 2), ANV_XY[0][1] - BASE_TOP) - K.FIT_D / 2,
             "모루: 창~구멍": min(Point(*xy).distance(box(*ANV_WIN)) for xy in ANV_XY) - K.FIT_D / 2,
             "모루: 창 위 때리는 면": ANV_TOP - ANV_WIN[3],
             "모루: 창~옆면": min(ANV_WIN[0] - (XR - ANV_W / 2), XR + ANV_W / 2 - ANV_WIN[2])}
    wmin = min(walls.values())
    geo = (("캠 판", cp), ("캠 팔", arm_plan().difference(K.fit_hole(hx, hy)).difference(K.turn_hole())), ("막대", rp), ("모루", ap))
    thin = {nm: K.D.thin_area(g, 2.0) for nm, g in geo}
    mw = [K.min_wall(g) for _, g in geo]
    mwv = min(v for v in mw if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레·홈·창·돌기), 2 mm 보다 얇은 곳이 거의 없음", wmin >= K.MIN_WALL - 1e-9 and mwv >= K.MIN_WALL - 1e-9 and sum(thin.values()) <= 0.5,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f" / 모양 안 가장 얇은 곳 {mwv:.1f} / 얇은 넓이 " + ", ".join(f"{k} {v:.2f}" for k, v in thin.items())))
    # 때리는 곳
    pad = ANV_TOP - ANV_WIN[3]
    cover = ANV_T >= ROD_D1 + 0.0 and XR - ANV_W / 2 <= XR - HEAD_W0 / 2 + 1e-9 and XR + ANV_W / 2 >= XR + HEAD_W0 / 2 - 1e-9
    rows.append(K.row("부딪히는 곳: 모루가 머리 아래 면을 온통 받치고(가로·앞뒤), 때리는 면 아래가 6 mm 이상 꽉 참, 납작하게 눕혀 뽑아 때리는 힘이 층 방향",
                      pad >= 6.0 and cover and HEAD_T >= 6.0,
                      f"모루 윗면 아래 {pad:.0f} mm 는 꽉 참, 모루 가로 {ANV_W:g}(머리 아래 {HEAD_W0:g}), 모루 앞뒤 두께 {ANV_T:g}(머리는 뒤판 앞 {ROD_D0:g}~{ROD_D0 + HEAD_T:g} mm)"))
    # 받침 없이
    disk = cam_plan()
    over = arm_plan().difference(disk.buffer(0.01))
    over_d = max([disk.distance(Point(x, y)) for pg in K.D.polys(over) for x, y in pg.exterior.coords] or [0.0])
    rows.append(K.row("받침 없이 뽑힘: 손잡이 팔이 캠 판 밖으로 나온 곳 1.85 mm 이하(구멍을 판 가장자리에서 가장 먼 자리에 둠, 더 줄이면 구멍 둘레 살이 2 mm 아래), 막대·모루는 같은 모양 기둥", over_d <= 1.85,
                      f"손잡이 팔 끝이 캠 판 밖으로 {over_d:.2f} mm 나옴(공중에 뜬 쪽이 1.8 mm 라서 서포트 없이 뽑혀요). 막대는 머리와 돌기가 위로 서는 자세, 돌기(앞으로 {STUD_ZF:g} mm)는 막대 면에서 곧게 올라와요"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('085-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"], max(b[3] - b[0], b[4] - b[1])))
    rows.append(K.row("부품이 256 mm 출력판 안", all(sz <= K.BED - 6 for _, sz in sizes), ", ".join(f"{n[4:-4]} {sz:.0f}" for n, sz in sizes) + " mm"))
    top = ROD_TOP + peak
    xs = [XR - HEAD_W0 / 2, CAM_AX[0] - 24.1, XR + ANV_W / 2, CAM_AX[0] + 24.1]
    low = min(CAM_AX[1] - 24.1, BASE_TOP)
    rows.append(K.row("뒤판·바닥판 안에 들어감(왼쪽 끝·오른쪽 끝·가장 높이 든 막대 꼭대기)",
                      min(xs) >= K.BOARD_X[0] + 8 and max(xs) <= K.BOARD_X[1] - 8 and top <= K.BOARD_Y[1] - 8 and CAM_AX[1] - 24.1 >= BASE_TOP + 4,
                      f"가로 {min(xs):.0f} ~ {max(xs):.0f}, 막대 꼭대기 쉴 때 {ROD_TOP:g}·가장 들렸을 때 {top:.0f}, 캠 아래 끝 {CAM_AX[1] - 24.1:.0f}"))
    return rows
