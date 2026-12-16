# 098 불규칙 진동 운동(고리 홈 팔) — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m098.ts, 키트 src/mm507/kit/k098.ts(LOOP098·loopArmAngle), 설계표 docs/mm507-sheets/098.md.
# 원판에 박힌 크랭크 핀이, 흔들리는 팔에 판 끝없는 홈(닫힌 고리 홈) 안에서 돌아 팔을 불규칙하게 흔들어요.
#
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 z −6~0).
# 원본과 같은 것: 크랭크 반지름 37.5(0.75), 홈 중심선 = 곧은 반길이 21.25(0.425) + 끝 반원 16.25(0.325)인 알약 고리,
#   닫힘 조건 곧은 반길이 + 끝 반원 = 크랭크 반지름, 홈 폭 6(0.12), 핀 지름 5.5(0.11), 바깥 테 5.75(0.115), 원판 반지름 50(1.0),
#   원판 중심과 받침축이 한 줄, 팔은 원판 앞, 홈은 팔 뒷면에 판 막힌 홈(판화의 점선). 핀이 위쪽 반 바퀴일 때 위쪽 길.
# 출력으로 바꾼 곳(GUIDE.simplify 에 모두 적음):
#   · 받침축 ↔ 원판 축 거리 78 → 80(구멍 격자). 원판 축 L8, 받침축 T8.
#   · 무대를 옆으로 세워(A줄이 아래) 팔이 받침축에 매달리게 했다. 갈림(핀이 고리 끝을 도는 곳)에서 팔의 무게가 팔을 가운데로
#     되돌려 핀이 늘 같은 길로 간다. 똑바로 세우면 무게가 팔을 한쪽으로 눌러 먼 끝에서 엉뚱한 길로 든다(검사에 숫자).
#     갈림에서는 홈 벽이 미는 힘이 받침축을 지나 팔을 돌리지 못하므로, 길을 정하는 것은 팔의 무게·관성·마찰뿐이다.
#     시간 흉내(dyn_run: 관성·무게·받침축 마찰·홈 벽 마찰·틈)로 보면 천천히(손잡이 2초 이상에 한 바퀴) 돌릴 때만 늘 제 길이고,
#     1초에 한 바퀴보다 빠르면 기세로 반대 길(팔 ±41도, +34도에서 바닥판에 부딪힘)에 들기도 한다 → 학생 글에 천천히·되돌리는 법.
#     무게 혹·동전은 도움이 안 된다: 무게 돌림힘과 받침축 마찰이 둘 다 무게에 비례하고, 먼 곳의 무게는 관성을 더 키운다.
#   · 팔이 원판 앞을 지나므로 원판 앞에 손잡이를 세울 수 없다(손잡이가 어느 반지름에 있든 팔의 목을 지나야 함).
#     그래서 원판 가장자리에 고무줄 홈을 내고, 아래(D8)의 작은 풀리 + 꼬치 손잡이로 고무줄 벨트를 돌려 원판을 돌린다.
#   · 홈 바닥 층에 가는 창(폭 3)을 내어 앞에서 핀이 보이게 했다. 창 사이 띠 4곳(모델의 띠쇠 다리 자리)이 섬을 바깥 테에 붙잡는다.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 98
NAME = "불규칙 진동 운동(고리 홈 팔)"
MODEL = "m098"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
M_O = (-0.75 * K.UNIT, 1.5 * K.UNIT)          # 모델 원판 중심 (−37.5, 75)
M_P = (0.81 * K.UNIT, 1.5 * K.UNIT)           # 모델 받침축 (40.5, 75)
M_D = 1.56 * K.UNIT                           # 모델 축 사이 78
HOLE_O, HOLE_P, HOLE_Q = "L8", "T8", "D8"     # 원판 축, 팔 받침축, 풀리 축
O = K.hole(HOLE_O)                            # (10, 90)
P = K.hole(HOLE_P)                            # (90, 90)
Q = K.hole(HOLE_Q)                            # (−70, 90)
D = P[0] - O[0]                               # 80

# ═════════════════ 모델 치수(×50) ═════════════════
C_R = 0.75 * K.UNIT                           # 크랭크 반지름 37.5
A_H = 0.425 * K.UNIT                          # 홈 중심선 곧은 구간 반길이 21.25
R_E = 0.325 * K.UNIT                          # 홈 중심선 끝 반원 반지름 16.25
M_GW = 0.12 * K.UNIT                          # 모델 홈 폭 6
M_PIN_D = 0.11 * K.UNIT                       # 모델 핀 지름 5.5 (틈 한쪽 0.25)
GW = 6.6                                      # 출력 홈 폭(꼬치 놀음 0.3 이 두 축에서 반대로 어긋나도 걸리지 않게)
PIN_D = 5.2                                   # 출력 핀 지름(틈 한쪽 0.7)
RIM = 0.115 * K.UNIT                          # 바깥 테 5.75
R_OUT = R_E + GW / 2 + RIM                    # 바깥 테 끝 반원 25.3
DISK_R = 1.0 * K.UNIT                         # 원판 반지름 50
M_TAIL = 0.42 * K.UNIT                        # 모델 꼬리 21
TAIL = 16.0                                   # 꼬리(뒤판 가장자리 안에 들게 줄임)
STRAP_X = 0.55 * A_H                          # 띠(모델 띠쇠 다리) 자리: 고리 가운데에서 ±11.7
STRAP_W = 6.0                                 # 띠 폭(홈을 따라 잰 길이)
WIN_W = 3.0                                   # 바닥 층 창 폭(핀 5.5 보다 좁아 핀 끝이 빠지지 않음)

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
DZ1 = 10.5                                    # 원판 z 0~10.5 (뒷면이 뒤판에 닿음)
G_FL = 2.0                                    # 고무줄 홈 아래(뒤) 날 두께
G_ROOT_Z = (2.0, 6.5)                         # 고무줄 홈 바닥 높이(앞뒤 4.5)
G_DEPTH = 3.0                                 # 고무줄 홈 깊이
GAP_DA = 2.0                                  # 원판 앞면 ↔ 팔 뒷면
AZ0 = DZ1 + GAP_DA                            # 팔 뒷면 11.5 (홈이 열린 면)
GROOVE_H = 6.5                                # 홈 깊이
AF0 = AZ0 + GROOVE_H                          # 홈 바닥 = 바닥 층 뒷면 18.0
FLOOR_T = 2.4                                 # 바닥 층 두께
AZ1 = AF0 + FLOOR_T                           # 팔 앞면 20.4
TIP_GAP = 0.5                                 # 핀 끝 ↔ 바닥 층
PIN_Z1 = AF0 - TIP_GAP                        # 핀 끝 17.2
BOSS_R = 6.5                                  # 받침 통 반지름(뒤판까지 내려와 사이띄개 구실)
RING_T, RING_GAP = 2.0, 0.4
P_RING_Z0 = AZ1 + RING_GAP                    # 20.8
PZ1 = 11.0                                    # 풀리 z 0~11
Q_RING_Z0 = PZ1 + RING_GAP                    # 11.4
HUB_R = 10.0
SPOKE_W = 8.0
RIM_IN = DISK_R - G_DEPTH - 3.0               # 원판 테 안쪽 반지름 44
PIN_BOSS_R = 7.0
O_HOLE_Z1 = DZ1 - 2.0                         # 원판 막힌 꼬치 구멍 끝 7.5 (앞 2 mm 막힘)

# ── 풀리 ──
PUL_R = 27.0                                  # 풀리 바깥(날) 반지름
PUL_ROOT = PUL_R - G_DEPTH                    # 24
PUL_RIM_IN = 20.0
PUL_HUB_R = 7.0
PUL_SPOKE_W = 7.0
HANDLE_R = 18.0                               # 손잡이 꼬치 구멍이 풀리 축에서 떨어진 거리
HANDLE_PAD = 5.5
HANDLE_SK = 45
HANDLE_BOT = 3.0                              # 손잡이 구멍 바닥(뒤 3 mm 막힘)
HANDLE_DEPTH = PZ1 - HANDLE_BOT               # 8
HANDLE_TIP = HANDLE_BOT + HANDLE_SK           # 48
FINGER_D, FINGER_LEN = 16.0, 15.0

# ── 고무줄 ──
BAND_W, BAND_T = 4.0, 1.5                     # 늘어난 고무줄 폭·두께
BAND_NAT = 300.0                              # 사 오는 고무줄 둘레(눌러 편 길이 15 cm)
BAND_Z = (2.25, 6.25)
R_BD = DISK_R - G_DEPTH + BAND_T / 2          # 원판 쪽 고무줄 가운데 반지름 47.75
R_BP = PUL_ROOT + BAND_T / 2                  # 풀리 쪽 24.75
T0_MIN, T0_MAX = 1.0, 5.0                     # 고무줄 당김(뉴턴) 가정: 약한 것 ~ 센 것

# ── 꼬치 ──
SK_BACK = 2.0
O_SK, O_BACK = 15, 2.0                        # 원판 축: 뒤 2, 판 6, 앞 7
O_FRONT = O_SK - K.BOARD_T - O_BACK           # 7
P_SK = 35                                     # 받침축: 뒤 2, 판 6, 앞 27
P_FRONT = P_SK - K.BOARD_T - SK_BACK
Q_SK = 25                                     # 풀리 축: 앞 17
Q_FRONT = Q_SK - K.BOARD_T - SK_BACK
SKEWERS = [
    dict(len=O_SK, count=1, use="원판 축(뒤로 2 mm, 앞으로 7 mm — 원판의 막힌 구멍에 들어가요)", at=[HOLE_O]),
    dict(len=P_SK, count=1, use="팔 받침축", at=[HOLE_P]),
    dict(len=Q_SK, count=1, use="풀리 축", at=[HOLE_Q]),
    dict(len=HANDLE_SK, count=1, use="손잡이(풀리 앞면의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = [(f"고무줄(폭 3~5 mm, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm(늘이지 않고 납작하게 놓으면 길이 약 {BAND_NAT / 20:.0f} cm))", "1개"),
       ("(헐거울 때만) 한 바퀴 둘레가 조금 더 짧은 같은 고무줄", "1개"),
       ("(핀과 홈이 뻑뻑할 때만) 양초 또는 초 조각 — 핀과 홈 벽에 문질러요", "조금")]

MU_LIST = (0.3, 0.5)
RHO = 1.24e-3                                 # g/mm³ (꽉 채움으로 잡아 무게를 넉넉히)
G_ACC = 9.81e-3                               # N/g
OMEGA_HAND = 2 * math.pi                      # 원판 1초에 한 바퀴(관성 힘 계산)


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=128):
    return Point(x, y).buffer(r, n // 4)


def cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else ([g] if not g.is_empty else [])


def revolve(prof, n=192):
    """(반지름, z) 윤곽을 z 축 둘레로 돌림"""
    return mf.Manifold.revolve(mf.CrossSection([prof]), n)


# ═════════════════ 홈 고리(팔 로컬: 받침점 = 원점, 고리는 −x 쪽) ═════════════════
def loop_line():
    """홈 중심선(알약 고리의 둘레 선)"""
    return LineString([(-D - A_H, 0.0), (-D + A_H, 0.0)]).buffer(R_E, 128).exterior


def channel_plan():
    """홈(핀이 도는 고리 모양 빈 곳)"""
    seg = LineString([(-D - A_H, 0.0), (-D + A_H, 0.0)])
    return seg.buffer(R_E + GW / 2, 128).difference(seg.buffer(R_E - GW / 2, 128))


def island_plan():
    seg = LineString([(-D - A_H, 0.0), (-D + A_H, 0.0)])
    return seg.buffer(R_E - GW / 2, 128)


def straps():
    return unary_union([box(-D + s * STRAP_X - STRAP_W / 2, -40, -D + s * STRAP_X + STRAP_W / 2, 40) for s in (-1, 1)])


def windows_plan():
    """바닥 층 창: 홈 중심선을 따라 폭 3, 띠 자리는 남김"""
    return loop_line().buffer(WIN_W / 2, 32).difference(straps())


def arm_outline():
    seg = LineString([(-D - A_H, 0.0), (-D + A_H, 0.0)])
    outer = seg.buffer(R_OUT, 128)
    x_n = -D + A_H + R_OUT - 3.0
    neck = Polygon([(x_n, -8.0), (-2.0, -5.5), (-2.0, 5.5), (x_n, 8.0)])
    tail = LineString([(0.0, 0.0), (TAIL, 0.0)]).buffer(4.5, 32)
    return unary_union([outer, neck, circ(BOSS_R + 0.3, n=96), tail])


def arm_groove_plan(hole=True):
    g = arm_outline().difference(channel_plan())
    return g.difference(K.turn_hole()) if hole else g


def arm_floor_plan(hole=True):
    g = arm_outline().difference(windows_plan())
    return g.difference(K.turn_hole()) if hole else g


@lru_cache(None)
def arm_local():
    """조립 z 그대로(받침점 = 원점). 뒤판 쪽 받침 통 + 홈 층 + 앞 바닥 층"""
    boss = K.prism(circ(BOSS_R, n=96), 0.0, AZ0 + 0.5)
    gl = K.prism(arm_groove_plan(False), AZ0, AF0)
    fl = K.prism(arm_floor_plan(False), AF0, AZ1)
    return (boss + gl + fl) - K.prism(K.turn_hole(), -1.0, AZ1 + 1.0)


def arm_solid(phi, dx=0.0, dy=0.0, dz=0.0):
    return arm_local().rotate((0.0, 0.0, phi)).translate((P[0] + dx, P[1] + dy, dz))


def arm_print():
    """앞면(바닥 층)이 바닥: 창은 첫 층의 틈, 홈은 위로 열리고 받침 통이 위로 서요"""
    return arm_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, AZ1))


# ═════════════════ 원판(로컬: 원판 중심 = 원점, 핀은 +x 쪽 C_R) ═════════════════
def disk_windows():
    spokes = unary_union([LineString([(0, 0), (60 * math.cos(k * 120 * DEG), 60 * math.sin(k * 120 * DEG))]).buffer(SPOKE_W / 2, 16)
                          for k in range(3)])
    keep = unary_union([circ(HUB_R), spokes, circ(PIN_BOSS_R, C_R, 0.0, 64)])
    w = circ(RIM_IN).difference(keep)
    return w.buffer(-1.5, 16).buffer(1.5, 16)


def disk_plan():
    return circ(DISK_R, n=256).difference(disk_windows())


def groove_cut(r_out, root, z_fl, z_root1):
    """고무줄 홈을 파낼 고리(반지름, z 단면을 돌림): 뒤 날 아래 면은 평평, 앞 날 아래 면은 45도 비탈(받침 없이 뽑힘)"""
    r2 = r_out + 2.0
    return revolve([(root, z_fl), (r2, z_fl), (r2, z_root1 + (r2 - root)), (root, z_root1)], 256).rotate((0.0, 0.0, 180.0 / 256))


@lru_cache(None)
def disk_local():
    m = K.prism(disk_plan(), 0.0, DZ1)
    m = m - groove_cut(DISK_R, DISK_R - G_DEPTH, G_ROOT_Z[0], G_ROOT_Z[1])
    m = m - K.prism(K.turn_hole(), -1.0, O_HOLE_Z1)
    m = m + cyl(PIN_D / 2, DZ1 - 1.0, PIN_Z1, C_R, 0.0, 64)
    return m


def disk_solid(theta, dx=0.0, dy=0.0, dz=0.0):
    return disk_local().rotate((0.0, 0.0, theta)).translate((O[0] + dx, O[1] + dy, dz))


def disk_print():
    return disk_local()


def pin_xy(theta, dx=0.0, dy=0.0):
    return (O[0] + dx + C_R * math.cos(theta * DEG), O[1] + dy + C_R * math.sin(theta * DEG))


# ═════════════════ 풀리(로컬: 풀리 중심 = 원점, 손잡이 구멍 +x 쪽) ═════════════════
def pulley_windows():
    spokes = unary_union([LineString([(0, 0), (40 * math.cos((60 + k * 120) * DEG), 40 * math.sin((60 + k * 120) * DEG))]).buffer(PUL_SPOKE_W / 2, 16)
                          for k in range(3)])
    keep = unary_union([circ(PUL_HUB_R), spokes, circ(HANDLE_PAD + 1.0, HANDLE_R, 0.0, 64)])
    w = circ(PUL_RIM_IN).difference(keep)
    return w.buffer(-1.5, 16).buffer(1.5, 16)


def pulley_plan():
    return circ(PUL_R).difference(pulley_windows())


@lru_cache(None)
def pulley_local():
    m = K.prism(pulley_plan(), 0.0, PZ1)
    m = m - groove_cut(PUL_R, PUL_ROOT, G_ROOT_Z[0], G_ROOT_Z[1])
    m = m - K.prism(K.turn_hole(), -1.0, PZ1 + 1.0)
    m = m - K.prism(K.fit_hole(HANDLE_R, 0.0), HANDLE_BOT, PZ1 + 1.0)
    return m


def pulley_solid(psi, dx=0.0, dy=0.0):
    return pulley_local().rotate((0.0, 0.0, psi)).translate((Q[0] + dx, Q[1] + dy, 0.0))


def pulley_print():
    return pulley_local()


def handle_solid(psi, dx=0.0, dy=0.0):
    return cyl(K.SKEWER_D / 2, HANDLE_BOT, HANDLE_TIP, HANDLE_R, 0.0, 32).rotate((0.0, 0.0, psi)).translate((Q[0] + dx, Q[1] + dy, 0.0))


def handle_xy(psi):
    return (Q[0] + HANDLE_R * math.cos(psi * DEG), Q[1] + HANDLE_R * math.sin(psi * DEG))


PARTS = [
    dict(file="098-disk.stl", label="크랭크 핀 원판(핀 + 고무줄 홈, 한 몸)", count=1, make=disk_print,
         pose="뒷면(평평한 면)을 바닥에 놓고 뽑아요. 핀이 위로 서요. 고무줄 홈의 앞쪽 모서리는 45도로 기울어 있어서 받침(서포트)이 필요 없어요"),
    dict(file="098-arm.stl", label="고리 홈 팔(받침 통 한 몸)", count=1, make=arm_print,
         pose="앞면(창이 난 바닥 층)을 바닥에 놓고 뽑아요. 홈이 위로 열리고 받침 통이 위로 서요. 받침 없이 뽑혀요"),
    dict(file="098-pulley.stl", label="손잡이 풀리(고무줄 홈 + 손잡이 구멍)", count=1, make=pulley_print,
         pose="뒷면을 바닥에 놓고 뽑아요. 손잡이 구멍이 위로 열려요. 받침 없이 뽑혀요"),
]


# ═════════════════ 무대·꼬치·고리 ═════════════════
def _sk(x, y, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=RING_T):
    g = circ(K.RING_OD / 2, x, y, 64).difference(circ(K.RING_D / 2, x, y, 48))
    return K.prism(g, z0, z0 + t)


def o_skewer(dx=0.0, dy=0.0):
    return _sk(O[0] + dx, O[1] + dy, -K.BOARD_T - O_BACK, O_FRONT)


def p_skewer(dx=0.0, dy=0.0):
    return _sk(P[0] + dx, P[1] + dy, -K.BOARD_T - SK_BACK, P_FRONT)


def q_skewer(dx=0.0, dy=0.0):
    return _sk(Q[0] + dx, Q[1] + dy, -K.BOARD_T - SK_BACK, Q_FRONT)


def p_ring():
    return _ring(P[0], P[1], P_RING_Z0)


def q_ring():
    return _ring(Q[0], Q[1], Q_RING_Z0)


def board_slab(holes=True):
    """뒤판(꼬치를 꽂는 세 구멍은 뚫어 둠)"""
    m = _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)
    if holes:
        for h in (O, P, Q):
            m = m - K.prism(K.fit_hole(*h), -K.BOARD_T - 1.0, 1.0)
    return m


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def band_plan(grow=0.0):
    """고무줄(앞에서 본 띠): 두 홈 바닥을 감싼 띠"""
    outer = unary_union([circ(R_BD + BAND_T / 2 + grow, *O, 256), circ(R_BP + BAND_T / 2 + grow, *Q, 128)]).convex_hull
    inner = unary_union([circ(R_BD - BAND_T / 2 + 0.02, *O, 256), circ(R_BP - BAND_T / 2 + 0.02, *Q, 128)]).convex_hull
    return outer.difference(inner)


def band_solid():
    return K.prism(band_plan(), *BAND_Z)


def band_len():
    dd = math.hypot(O[0] - Q[0], O[1] - Q[1])
    e = R_BD - R_BP
    return 2 * math.sqrt(dd * dd - e * e) + math.pi * (R_BD + R_BP) + 2 * e * math.asin(e / dd)


def wrap_small():
    dd = math.hypot(O[0] - Q[0], O[1] - Q[1])
    return math.pi - 2 * math.asin((R_BD - R_BP) / dd)


# ═════════════════ 움직임: 닫힌 식(모델 k098.ts 의 loopArmAngle 과 같은 식, D = 80) ═════════════════
def beta_of(d):
    xN, xF = D - A_H, D + A_H
    dd = min(xF + R_E, max(xN - R_E, d))
    if dd <= math.hypot(xN, R_E):
        cs = min(1.0, max(-1.0, (xN * xN + R_E * R_E - dd * dd) / (2 * xN * R_E)))
        ps = math.acos(cs)
        return math.atan2(R_E * math.sin(ps), xN - R_E * cs)
    if dd <= math.hypot(xF, R_E):
        return math.atan2(R_E, math.sqrt(dd * dd - R_E * R_E))
    sn = min(1.0, max(-1.0, (dd * dd - xF * xF - R_E * R_E) / (2 * xF * R_E)))
    return math.atan2(R_E * math.sqrt(1 - sn * sn), xF + R_E * sn)


def phi_branch(theta_deg, other=False):
    """팔 각(도). 기본 = 핀이 있는 반 바퀴 쪽 길(모델 loopArmAngle). other=True 면 반대 길"""
    th = theta_deg * DEG
    s, c = math.sin(th), math.cos(th)
    delta = math.atan2(C_R * s, D - C_R * c)
    d = math.hypot(C_R * s, D - C_R * c)
    sg = 1.0 if s >= 0 else -1.0
    if other:
        sg = -sg
    return (sg * beta_of(d) - delta) / DEG


@lru_cache(None)
def motion_table(step=0.1):
    th = np.arange(0.0, 360.0 + 1e-9, step)
    ph = np.array([phi_branch(t) for t in th])
    sl = np.gradient(ph, step)
    return th, ph, sl


def motion_numbers():
    th, ph, sl = motion_table()
    i0, i1 = int(ph.argmin()), int(ph.argmax())
    return dict(lo=float(ph.min()), hi=float(ph.max()), th_lo=float(th[i0]), th_hi=float(th[i1]),
                span1=float(th[i1] - th[i0]), span2=float(360.0 - (th[i1] - th[i0])),
                s_min=float(sl.min()), s_max=float(sl.max()), th_smin=float(th[int(sl.argmin())]), th_smax=float(th[int(sl.argmax())]),
                s0=float(sl[1]), s180=float(sl[1800]))


# ═════════════════ 움직임: 실제 윤곽으로 따라가기 ═════════════════
@lru_cache(None)
def pin_radius_real():
    """원판 입체를 홈 높이에서 잘라 잰 핀 단면의 가장 큰 반지름"""
    sl = K.D.man_slice(disk_local(), (AZ0 + PIN_Z1) / 2)
    pin = [g for g in _slices(sl) if g.distance(Point(C_R, 0.0)) < 0.01]
    return max(math.hypot(x - C_R, y) for g in pin for x, y in g.exterior.coords)


@lru_cache(None)
def feasible_region():
    """팔 입체를 홈 높이에서 잘라 얻은 홈(빈 고리) − 핀 반지름 = 핀 중심이 있을 수 있는 곳(팔 로컬)"""
    sl = K.D.man_slice(arm_local(), (AZ0 + AF0) / 2)
    parts = _slices(sl)
    outer = max(parts, key=lambda g: g.area)
    hole = max((Polygon(r) for r in outer.interiors), key=lambda p: p.area)
    isl = unary_union([g for g in parts if g is not outer])
    ch = hole.difference(isl)
    feas = ch.buffer(-pin_radius_real(), 64)
    shapely.prepare(feas)
    return feas, ch


def _local(px, py, phis, pvx, pvy):
    """핀 중심(무대 좌표)을 팔 각 phis(도 배열)일 때 팔 로컬로"""
    a = -np.radians(phis)
    dx, dy = px - pvx, py - pvy
    return dx * np.cos(a) - dy * np.sin(a), dx * np.sin(a) + dy * np.cos(a)


def _runs(mask):
    idx = np.flatnonzero(np.diff(np.concatenate(([0], mask.astype(np.int8), [0]))))
    return list(zip(idx[0::2], idx[1::2] - 1))


def simulate(model="lazy", direction=1, revs=3, step=0.5, dO=(0.0, 0.0), dP=(0.0, 0.0), th0=90.0, phi0=None, win=8.0, res=0.008, cg_dir=180.0, hang_band=0.0):
    """원판을 direction(+1 반시계) 으로 revs 바퀴 돌리며 팔 각을 실제 홈 윤곽으로 따라감.
    model: lazy = 마찰만(팔은 밀릴 때만 가장 조금 움직임), hang = 무대를 옆으로 세워 매단 팔(무게가 가장 낮은 자세 쪽으로),
           upright = 똑바로 세운 무대(무게가 팔 고리 쪽을 아래로).
    핀 중심이 들어갈 수 있는 각의 구간 가운데 지금 각과 이어진 구간 안에서만 움직인다(벽을 뚫고 건너뛰지 않음).
    돌려주는 값: [(원판 각, 팔 각)]"""
    feas, _ = feasible_region()
    pvx, pvy = P[0] + dP[0], P[1] + dP[1]
    phi = phi_branch(th0) if phi0 is None else phi0
    out = []
    n = int(round(360.0 * revs / step))
    grid = np.arange(-win, win + res / 2, res)
    for k in range(n + 1):
        th = th0 + direction * step * k
        px, py = pin_xy(th, *dO)
        cand = phi + grid
        lx, ly = _local(px, py, cand, pvx, pvy)
        ok = shapely.contains_xy(feas, lx, ly)
        if not ok.any():
            raise RuntimeError(f"핀이 홈에 들어갈 팔 각이 없음: 원판 {th:.1f}도")
        runs = _runs(ok)
        i_now = len(grid) // 2
        # 지금 각과 이어진 구간(지금 각이 막혔으면 가장 가까운 구간)
        best = min(runs, key=lambda r: 0 if r[0] <= i_now <= r[1] else min(abs(r[0] - i_now), abs(r[1] - i_now)))
        lo, hi = cand[best[0]], cand[best[1]]
        if model == "lazy":
            phi = min(max(phi, lo), hi)
        elif model == "hang":
            eq = 180.0 - cg_dir                     # 무게중심이 곧장 아래(무대 −x)로 오는 팔 각
            # 받침축 마찰 때문에 팔은 eq 둘레 hang_band 안이면 그 자리에 서 있고, 밖이면 무게가 띠 끝까지 끌어내림
            phi = min(max(phi, eq - hang_band), eq + hang_band)
            phi = min(max(phi, lo), hi)
        else:
            phi = hi                                # 똑바로 세운 무대: 고리 쪽이 내려가는(각 +) 쪽 끝
        if hi - lo > 2 * win - 4 * res:
            raise RuntimeError(f"구간이 창보다 넓음 {th} {lo} {hi} {phi}")
        out.append((th, phi, lo, hi))
    return out


def sim_stats(seq, step=0.5):
    """첫 바퀴 뒤 기록에서: 팔 각 범위, 핀 쪽 길(모델 식)과의 차이, 두 길이 5도 넘게 갈라진 곳에서 반대 길과 가장 가까운 거리,
    바퀴마다 같은 각에서 팔 각이 같은지"""
    per = int(round(360.0 / step))
    rest = seq[per:]
    ph = np.array([r_[1] for r_ in rest])
    a = np.array([phi_branch(r_[0] % 360.0) for r_ in rest])
    b = np.array([phi_branch(r_[0] % 360.0, True) for r_ in rest])
    split = np.abs(a - b) > 5.0
    nrev = len(seq) // per
    rep = max((abs(seq[per * r][1] - seq[per][1]) for r in range(2, nrev)), default=0.0)
    return dict(lo=float(ph.min()), hi=float(ph.max()), dev_a=float(np.abs(ph - a).max()),
                dev_a_split=float(np.abs(ph - a)[split].max()), near_b=float(np.abs(ph - b)[split].min()), rep=float(rep))


@lru_cache(None)
def sims():
    cg = arm_mass()["cg_dir"]
    out = {}
    for model in ("lazy", "hang", "upright"):
        for dr in (1, -1):
            out[(model, dr)] = simulate(model, dr, 3, cg_dir=cg, hang_band=hang_band(max(MU_LIST)))
    return out


def hang_band(mu):
    """매단 팔이 받침축 마찰로 가운데(가장 낮은 자세)에서 벗어난 채 서 있을 수 있는 가장 큰 각(도):
    무게 돌림힘 W·L·sin(각) = 마찰 돌림힘 mu·꼬치 반지름·W"""
    am = arm_mass()
    L = math.hypot(am["cg"][0], am["cg"][1])
    return math.degrees(math.asin(min(1.0, mu * K.SKEWER_D / 2 / L)))


# ═════════════════ 무게·관성 ═════════════════
@lru_cache(None)
def arm_mass():
    import trimesh
    tm = K.to_mesh(arm_local())
    tm = trimesh.Trimesh(tm.vertices, tm.faces, process=True)
    m = float(tm.volume) * RHO
    cg = tm.center_mass
    # 받침점(원점) 둘레 z 축 관성(g·mm²)
    I = float(tm.moment_inertia[2, 2] + tm.volume * (cg[0] ** 2 + cg[1] ** 2)) * RHO
    return dict(m=m, cg=(float(cg[0]), float(cg[1]), float(cg[2])), I=I, cg_dir=math.degrees(math.atan2(cg[1], cg[0])) % 360.0)


# ═════════════════ 힘: 핀이 홈 벽을 미는 힘·끼임 ═════════════════
def _loop_normal(lx, ly):
    """팔 로컬 점에서 가장 가까운 홈 중심선 점과 바깥쪽 법선"""
    x0, x1 = -D - A_H, -D + A_H
    if x0 <= lx <= x1:
        return (lx, math.copysign(R_E, ly)), (0.0, math.copysign(1.0, ly))
    cx = x1 if lx > x1 else x0
    v = (lx - cx, ly)
    n = math.hypot(*v)
    return (cx + R_E * v[0] / n, R_E * v[1] / n), (v[0] / n, v[1] / n)


def _pin_geom(th, ph, direction, w_arm):
    """핀 자리·팔 로컬 자리·홈 바깥쪽 법선(무대 좌표)·미끄럼 방향"""
    px, py = pin_xy(th)
    a = ph * DEG
    lx, ly = _local(px, py, np.array([ph]), P[0], P[1])
    lx, ly = float(lx[0]), float(ly[0])
    cpt, nl = _loop_normal(lx, ly)
    side = 1.0 if (lx - cpt[0]) * nl[0] + (ly - cpt[1]) * nl[1] >= 0 else -1.0
    n0 = (nl[0] * math.cos(a) - nl[1] * math.sin(a), nl[0] * math.sin(a) + nl[1] * math.cos(a))
    rp_ = (px - P[0], py - P[1])
    ro_ = (px - O[0], py - O[1])
    vpin = (-ro_[1] * direction, ro_[0] * direction)
    varm = (-rp_[1] * w_arm, rp_[0] * w_arm)
    vr = (vpin[0] - varm[0], vpin[1] - varm[1])
    vn = math.hypot(*vr)
    e = (vr[0] / vn, vr[1] / vn) if vn > 1e-9 else (0.0, 0.0)
    return rp_, ro_, n0, side, e


def _gravity_moment(ph, turn):
    am = arm_mass()
    W = am["m"] * G_ACC
    g = (-math.sin(turn * DEG), -math.cos(turn * DEG))      # 아래 방향(무대 좌표). turn 90: 무대 −x 가 아래
    a = ph * DEG
    cx = am["cg"][0] * math.cos(a) - am["cg"][1] * math.sin(a)
    cy = am["cg"][0] * math.sin(a) + am["cg"][1] * math.cos(a)
    return cx * W * g[1] - cy * W * g[0], (W * g[0], W * g[1])


def _disk_torque(ro_, F, direction, mu, t0):
    rs = K.SKEWER_D / 2
    T = direction * (ro_[0] * F[1] - ro_[1] * F[0])
    return T + mu * rs * math.hypot(F[0] + 2 * t0, F[1])     # 원판 축 받침: 고무줄 두 가닥 + 핀 힘


@lru_cache(None)
def slop_table():
    """원판 각(1도마다) → 팔 각 놀음 폭(도): 매단 팔 따라가기(반시계)에서 잰, 핀이 홈에 들어갈 수 있는 팔 각 구간의 폭"""
    seq = sims()[("hang", 1)]
    per = int(round(360.0 / 0.5))
    w = {}
    for r_ in seq[per:per * 2]:
        k = int(round(r_[0] % 360.0)) % 360
        w[k] = max(w.get(k, 0.0), r_[3] - r_[2])
    return w


def force_drive(mu, direction=1, omega=OMEGA_HAND, t0=T0_MAX, turn=90.0):
    """핀 쪽 길을 따라 한 바퀴(1도마다). 팔이 가야 할 쪽으로 팔을 밀어야 할 돌림힘
    need = (관성 − 무게 돌림힘)·움직이는 쪽 + 받침축 마찰. need ≤ 0 이면 팔이 제 무게·기세로 가고 핀은 따라가기만 해요(핀 힘 0).
    need > 0 이면 핀이 홈 벽(바깥 벽 또는 섬 벽)을 밀어야 하는데, 핀 힘 + 미끄럼 마찰(마찰 계수 mu)이 팔을 그쪽으로 돌릴 수 있는 벽 중
    힘이 가장 작은 것을 골라요. 그런 벽이 없으면 끼임(inf).
    돌려주는 값: [(원판 각, 핀 힘 N, 원판을 막는 돌림힘 N·mm, 밀기 각 도, 미는 중인지)]"""
    am = arm_mass()
    I_nmm = am["I"] * 1e-6                            # N·mm·s²
    rs = K.SKEWER_D / 2
    out = []
    for th in range(360):
        h = 0.05
        ph = phi_branch(th)
        r1 = (phi_branch(th + h) - phi_branch(th - h)) / (2 * h)
        r2 = (phi_branch(th + h) - 2 * ph + phi_branch(th - h)) / (h * h) / DEG
        w_arm = direction * r1
        m = math.copysign(1.0, w_arm)
        rp_, ro_, n0, side, e = _pin_geom(th, ph, direction, w_arm)
        Mg, Wv = _gravity_moment(ph, turn)
        Mi = I_nmm * r2 * omega * omega
        tang = (-rp_[1], rp_[0])
        pa = math.degrees(math.acos(min(1.0, abs(n0[0] * tang[0] + n0[1] * tang[1]) / math.hypot(*tang))))
        need0 = (Mi - Mg) * m + mu * rs * math.hypot(*Wv)
        if need0 <= 0:
            out.append((th, 0.0, _disk_torque(ro_, (0.0, 0.0), direction, mu, t0), pa, False))
            continue
        best = None
        for s in (1.0, -1.0):
            fx, fy = s * n0[0] + mu * e[0], s * n0[1] + mu * e[1]
            k = (rp_[0] * fy - rp_[1] * fx) * m
            if k <= 1e-9:
                continue
            N = need0 / k
            for _ in range(60):                       # 받침축 마찰은 핀 힘에도 커져요
                N2 = ((Mi - Mg) * m + mu * rs * math.hypot(N * fx + Wv[0], N * fy + Wv[1])) / k
                if abs(N2 - N) < 1e-12:
                    break
                N = N2
            if best is None or N < best[0]:
                best = (N, (N * fx, N * fy))
        if best is None:
            out.append((th, float("inf"), float("inf"), pa, True))
            continue
        out.append((th, best[0], _disk_torque(ro_, best[1], direction, mu, t0), pa, True))
    return out


@lru_cache(None)
def force_summary():
    """마찰 0.3·0.5, 두 방향, 천천히·1초에 한 바퀴, 고무줄 당김 약한 것·센 것 모두에서 한 바퀴 힘"""
    res = {}
    for mu in MU_LIST:
        for dr in (1, -1):
            for om in (0.0, OMEGA_HAND):
                for t0 in (T0_MIN, T0_MAX):
                    cyc = force_drive(mu, dr, om, t0)
                    push = [c for c in cyc if c[4]]
                    k = max(range(len(cyc)), key=lambda i: cyc[i][1])
                    res[(mu, dr, om, t0)] = dict(N=cyc[k][1], at=cyc[k][0], pa_at=cyc[k][3], T=max(c[2] for c in cyc),
                                                 npush=len(push), pa=max((c[3] for c in push), default=0.0))
    return res


# ═════════════════ 움직임: 시간 흉내(관성·무게·받침축 마찰·홈 벽 마찰·틈) ═════════════════
# 원판은 손이 정한 빠르기로 돌고(핀 자리가 시간에 따라 정해짐), 팔은 제 관성으로 움직인다.
# 핀이 홈 벽(바깥 벽·섬 벽)에 닿으면 벽이 아주 단단한 용수철처럼 밀고(눌림 0.01~0.02 mm 에 1 뉴턴), 미끄러지는 쪽으로 벽 마찰.
# 받침축 마찰은 꼬치 반지름에서, 받침축이 받는 힘(팔 무게 + 핀 힘)에 비례하고, 멈춘 팔은 마찰을 넘는 돌림힘이 올 때까지 서 있다.
# 무게 방향: 옆으로 세운 무대는 바닥판이 뒤판보다 양 끝에서 5 mm 길어, 바닥판 끝과 뒤판 먼 모서리가 책상에 닿게 조금 기운다.
STAGE_TILT = -math.degrees(math.atan2(5.0, K.BOARD_Y[1] - K.BASE_TOP))   # 약 −1.7도(무게가 뒤판 +y 쪽으로 조금)
DYN_DT, DYN_K = 2e-4, 5.0e4                   # 시간 간격(초), 벽 단단함(밀리뉴턴/mm)
SLOW_RPS = (0.25, 0.5)                        # 손잡이 4초·2초에 한 바퀴
FAST_RPS = (1.0, 2.5)                         # 손잡이 1초에 1바퀴·2.5바퀴


def _seg_s(lx, ly):
    x0, x1 = -D - A_H, -D + A_H
    dx = lx - x0 if lx < x0 else (lx - x1 if lx > x1 else 0.0)
    s = math.hypot(dx, ly)
    return s, dx / s, ly / s


def dyn_run(rps, direction=1, mu_p=0.3, mu_w=0.3, tilt=STAGE_TILT, mode="hang", start="A", revs=3, th0=90.0, dt=DYN_DT, kc=DYN_K):
    """손잡이 rps 바퀴/초로 원판을 direction(+1 반시계) 으로 돌리며 팔을 시간에 따라 움직임.
    start = A(모델 길) 또는 B(반대 길)에서 멈춘 채 시작. mode: hang(옆으로 세움) / upright(똑바로 세움).
    돌려주는 값: verdict(반 바퀴마다 원판 th0+180·k 도에서 팔이 모델 길(A)·반대 길(B) 중 어느 쪽에 가까운지), 첫 바퀴 뒤 팔 각 범위, 핀 힘 가장 큼(뉴턴)"""
    am = arm_mass()
    m, cgl, inertia = am["m"] * 1e-3, am["cg"][0], am["I"] * 1e-3          # kg, mm, kg·mm²
    g = 9810.0
    rp = pin_radius_real()
    slo, shi = R_E - GW / 2 + rp, R_E + GW / 2 - rp
    rs = K.SKEWER_D / 2
    m_eff = inertia / D ** 2
    cc = 2 * math.sqrt(kc * m_eff) * 0.7
    wd = 2 * math.pi * rps / SPEED_RATIO
    T = revs * 2 * math.pi / wd
    if mode == "hang":
        gx, gy = -math.cos(tilt * DEG), -math.sin(tilt * DEG)
    else:
        gx, gy = math.sin(tilt * DEG), -math.cos(tilt * DEG)
    Wx, Wy = m * g * gx, m * g * gy
    phi = phi_branch(th0, other=(start == "B")) * DEG
    w, t = 0.0, 0.0
    thd = direction * wd
    lo, hi, peak = 1e9, -1e9, 0.0
    checks, nxt = [], th0 + direction * 180.0
    while t < T:
        th = th0 * DEG + thd * t
        ct, st_ = math.cos(th), math.sin(th)
        px, py = O[0] + C_R * ct, O[1] + C_R * st_
        vpx, vpy = -C_R * st_ * thd, C_R * ct * thd
        c, s_ = math.cos(phi), math.sin(phi)
        dx, dy = px - P[0], py - P[1]
        lx, ly = dx * c + dy * s_, -dx * s_ + dy * c
        s, nx, ny = _seg_s(lx, ly)
        Fx = Fy = tau_c = 0.0
        pen, sg = (s - shi, 1.0) if s > shi else ((slo - s, -1.0) if s < slo else (0.0, 0.0))
        if pen > 0:
            bnx, bny = sg * (nx * c - ny * s_), sg * (nx * s_ + ny * c)       # 핀이 벽을 미는 방향(무대 좌표)
            cx, cy = dx + bnx * rp, dy + bny * rp                          # 닿는 점(받침점 기준)
            vrx, vry = vpx + cy * w, vpy - cx * w                          # 팔에 대한 핀의 빠르기
            nf = max(0.0, kc * pen + cc * (vrx * bnx + vry * bny))
            tx, ty = -bny, bnx
            ft = mu_w * nf * math.tanh((vrx * tx + vry * ty) / 0.5)
            Fx, Fy = nf * bnx + ft * tx, nf * bny + ft * ty
            tau_c = cx * Fy - cy * Fx
            peak = max(peak, nf)
        tau = tau_c + cgl * c * Wy - cgl * s_ * Wx
        tf = mu_p * rs * math.hypot(Fx + Wx, Fy + Wy)
        if w == 0.0:
            acc = 0.0 if abs(tau) <= tf else (tau - math.copysign(tf, tau)) / inertia
        else:
            acc = (tau - math.copysign(tf, w)) / inertia
        w2 = w + acc * dt
        w = 0.0 if (w != 0.0 and w2 * w < 0 and abs(tau) <= tf) else w2
        phi += w * dt
        t += dt
        if t > 2 * math.pi / wd:
            lo, hi = min(lo, phi / DEG), max(hi, phi / DEG)
        thdeg = th / DEG
        if (thdeg - nxt) * direction >= 0:
            a_, b_ = phi_branch(thdeg % 360.0), phi_branch(thdeg % 360.0, True)
            checks.append("A" if abs(phi / DEG - a_) < abs(phi / DEG - b_) else "B")
            nxt += direction * 180.0
    return dict(verdict="".join(checks), lo=lo, hi=hi, peak=peak / 1000.0)


@lru_cache(None)
def dyn_table():
    """천천히·빠르게, 받침축 마찰 0.3·0.5 × 홈 벽 마찰 0.3·0.5, 두 방향, 무대 기울기 ±1.7도, 계산 설정 두 가지(벽 단단함·시간 간격)"""
    res = {}
    nums = ((DYN_DT, DYN_K), (1e-4, 1.0e5))
    for rps in SLOW_RPS + FAST_RPS:
        for mp in MU_LIST:
            for mw in MU_LIST:
                for dr in (1, -1):
                    for tl in (STAGE_TILT, -STAGE_TILT):
                        for k_, (dt_, kc_) in enumerate(nums):
                            res[(rps, mp, mw, dr, round(tl, 2), k_, "A")] = dyn_run(rps, dr, mp, mw, tl, dt=dt_, kc=kc_)
                            if rps in SLOW_RPS:
                                res[(rps, mp, mw, dr, round(tl, 2), k_, "B")] = dyn_run(rps, dr, mp, mw, tl, start="B", dt=dt_, kc=kc_)
    return res


def wrong_hit_angle():
    """반대 길(팔이 40도 넘게 흔들림)로 들면 팔이 바닥판(옆으로 세운 무대의 오른쪽 벽)에 닿는 팔 각(도)"""
    for ph10 in range(150, 460):
        if arm2d(ph10 / 10.0).bounds[1] < K.BASE_TOP:
            return ph10 / 10.0
    return None


def belt_capacity(mu, t0=T0_MIN):
    """고무줄이 헛돌지 않고 원판에 줄 수 있는 가장 큰 돌림힘(N·mm). 작은 풀리 감김각에서"""
    ea = math.exp(mu * wrap_small())
    dT = 2 * t0 * (ea - 1) / (ea + 1)
    return dT * R_BD, dT


# ═════════════════ 학생 글 ═════════════════
_MN = motion_numbers()
TH_FIG = 40.0                                 # 그림 자세: 원판 40도
SPEED_RATIO = R_BD / R_BP                     # 손잡이 몇 바퀴에 원판 한 바퀴


def _r(v, n=0):
    return f"{v:.{n}f}"


GUIDE = dict(
    principle="원판에 박힌 작은 기둥(크랭크 핀)이 팔 뒷면에 판 홈 속을 돌아요. 이 홈은 끝이 없는 고리 모양이에요(알약 모양의 둘레를 따라 판 홈). "
              "고리 홈 안쪽에 남은 덩어리를 섬이라고 불러요. 섬은 바닥 층(팔 앞면의 얇은 판)에 붙어 있어서 떨어지지 않아요. "
              "팔은 위쪽 받침축(팔을 매달아 두는 축)에 매달려 아래로 늘어져 있고, 고리도 위아래로 길게 서 있어요. 그래서 고리에는 왼쪽 길과 오른쪽 길이 있어요. "
              "핀은 원판이 한 바퀴 돌 때 고리를 한 바퀴 돌아요. 핀이 원판의 왼쪽 반에 있을 때는 고리의 왼쪽 길, 오른쪽 반에 있을 때는 오른쪽 길을 지나요. "
              "그런데 고리의 위 끝과 아래 끝(반원 부분)에서는 핀이 왼쪽 길과 오른쪽 길 중 어느 쪽으로도 들어갈 수 있어요. 이런 곳을 갈림이라고 해요. "
              f"이 장치에서는 팔이 받침축({HOLE_P})에 매달려 있어서, 팔의 무게가 팔을 가운데로 되돌려요. 그래서 손잡이를 천천히 돌리면 핀은 갈림에서 언제나 제 길로 들어가요. "
              "너무 빨리 돌리면 팔이 제 힘에 밀려 갈림을 넘어가 핀이 반대 길로 들 수 있어요. "
              f"팔은 원판 한 바퀴에 한 번 좌우로 흔들려요(가운데에서 양쪽으로 {_r(_MN['hi'])}도쯤). 그런데 흔들림이 고르지 않아요(불규칙). "
              f"손잡이를 시계 반대 방향으로 돌리면, 팔 아래 끝이 오른쪽으로 가는 동안 원판은 약 {_r(_MN['span1'])}도 돌고, 왼쪽으로 돌아오는 동안은 약 {_r(_MN['span2'])}도만 돌아요. "
              f"돌아올 때 가장 빠르면 원판이 10도 돌 때 팔이 {_r(10 * abs(_MN['s_min']), 1)}도 움직이고, 오른쪽으로 갈 때는 가장 빠를 때도 {_r(10 * _MN['s_max'], 1)}도예요. "
              f"핀이 고리 끝을 지날 때도 팔의 빠르기가 달라요. 원판이 0도에 올 때는 팔이 왼쪽으로 돌아오는 중이라 원판 10도에 {_r(10 * abs(_MN['s0']), 1)}도, 원판이 180도에 올 때는 오른쪽으로 가는 중이라 {_r(10 * abs(_MN['s180']), 1)}도 움직여요. "
              "원판은 고무줄 벨트(두 바퀴를 감아 도는 고무줄)로 아래의 작은 바퀴(풀리)와 이어져 있어요. 손잡이는 풀리에 꽂아요.",
    steps=[
        f"꼬치를 표대로 잘라요. {O_SK} mm 1개, {Q_SK} mm 1개, {P_SK} mm 1개, {HANDLE_SK} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "무대를 옆으로 돌려 놓아요. A줄 쪽이 책상에 닿게 두면, 바닥판이 오른쪽 벽이 되고 T줄이 맨 위에 와요.",
        f"뒤판에 꼬치를 뒤에서 꼭 끼워요. {HOLE_O} 에 {O_SK} mm(앞으로 {O_FRONT:g} mm), {HOLE_P} 에 {P_SK} mm(앞으로 {P_FRONT:g} mm), {HOLE_Q} 에 {Q_SK} mm(앞으로 {Q_FRONT:g} mm)예요.",
        f"고무줄을 원판 가장자리의 홈에 걸어요. 원판의 평평한 뒷면이 뒤판 쪽, 핀이 앞을 보게 해서 원판의 막힌 구멍을 {HOLE_O} 꼬치에 끼우고 뒤판까지 밀어요.",
        f"풀리를 손잡이 구멍이 앞을 보게 {HOLE_Q} 꼬치에 끼워 뒤판까지 밀어요. 고무줄을 늘여 풀리 홈에 걸고, 꼬치 앞끝에 얇은 고리를 끼워요.",
        f"팔을 홈이 있는 쪽(받침 통이 튀어나온 면)이 뒤판 쪽을 보게 들고, 받침 통 구멍을 {HOLE_P} 꼬치에 끼워요.",
        "팔을 뒤판 쪽으로 밀면서 핀이 고리 홈에 들어가게 맞춰요. 앞면의 가는 창으로 핀이 보여요. 꼬치 앞끝에 얇은 고리를 끼워요.",
        f"{HANDLE_SK} mm 꼬치를 풀리 앞면의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 손잡이예요.",
        "다른 손으로 무대 위쪽 가장자리를 가볍게 눌러 잡고, 손잡이를 천천히(한 바퀴에 2초보다 느리게) 돌려요. 옆으로 돌려 세운 무대는 손잡이를 세게 밀면 넘어질 수 있어요. "
        "팔이 빨랐다 느렸다 하며 흔들려요. 반대로도 돌려 봐요.",
        "너무 빨리 돌려서 핀이 반대 길로 들면 팔이 크게 흔들려 바닥판(오른쪽 벽)에 부딪히고 멈춰요. 그러면 손잡이를 반대로 조금 돌렸다가 천천히 다시 돌려요. "
        "한두 번 갈림을 지나면 핀이 제 길로 돌아와요.",
    ],
    ask=["팔 아래 끝이 오른쪽으로 갈 때와 왼쪽으로 돌아올 때, 어느 쪽이 더 빨라요? 손잡이를 반대로 돌리면 어떻게 바뀌어요?",
         "핀이 고리 끝(갈림)에 왔을 때 팔을 손가락으로 살짝 한쪽으로 밀고 돌리면 무엇이 달라져요? 무대를 똑바로 세우면 어떻게 될까요?"],
    simplify=[
        f"크랭크 반지름 {C_R:g} mm, 홈 고리(곧은 부분의 반 길이 {A_H:g} mm, 끝 반원 반지름 {R_E:g} mm), 원판 반지름 {DISK_R:g} mm, 홈 바깥의 테(둘레 턱) {RIM:g} mm 는 모델과 같아요. "
        "곧은 반길이와 끝 반원 반지름을 더하면 크랭크 반지름과 같아서 핀이 고리를 한 바퀴 돌 수 있어요.",
        f"원판 축과 받침축 사이는 모델 {M_D:g} mm 를 구멍 간격에 맞춰 {D:g} mm({HOLE_O}, {HOLE_P})로 했어요. 그래서 흔들림이 모델의 15.8도보다 조금 작아요. "
        f"원판 축은 모델 자리에서 {math.hypot(O[0] - M_O[0], O[1] - M_O[1]):.0f} mm 옮겼어요.",
        f"홈 폭은 모델 {M_GW:g} mm 를 {GW:g} mm 로, 핀 지름은 {M_PIN_D:g} mm 를 {PIN_D:g} mm 로 했어요. 꼬치가 조금 비뚤게 꽂혀도 걸리지 않게 틈을 키운 거예요. "
        "그만큼 팔이 조금 덜 흔들리고(가운데에서 양쪽으로 15도쯤), 갈림에서 팔이 틈만큼 덜컥 움직여요.",
        "무대를 옆으로 돌려 놓고 팔을 매달았어요. 모델은 모터로 돌리고 팔이 가로로 누워 있어요. 똑바로 세운 무대에서는 팔의 무게가 팔을 한쪽으로 눌러서 "
        "핀이 고리 끝에서 반대 길로 들어가요. 그러면 팔이 훨씬 크게(40도 넘게) 흔들려서 다른 장치가 돼요.",
        "팔이 원판 앞을 지나가서 원판에 손잡이를 세울 자리가 없어요. 그래서 원판 가장자리에 고무줄 홈을 내고, 아래쪽 풀리를 손잡이로 돌려 고무줄 벨트로 원판을 돌려요. 모델에는 풀리와 손잡이가 없어요.",
        f"홈은 팔 뒷면에서 앞쪽으로 {GROOVE_H:g} mm 만 판 막힌 홈이에요(원래 그림의 점선 홈과 같아요). 앞면 바닥 층에는 핀이 보이게 폭 {WIN_W:g} mm 의 가는 창을 내고, "
        f"모델의 띠쇠(팔을 붙잡는 쇠붙이)가 닿는 다리 자리 네 곳은 막아 두었어요. 팔 꼬리(팔의 아래쪽 끝)는 {M_TAIL:g} mm 를 {TAIL:g} mm 로 줄였어요.",
        "원판과 팔은 꼬치에 끼워 돌아요(원판은 막힌 구멍, 팔은 받침 통). 원판 뒷면과 팔의 받침 통이 뒤판에 닿아 앞뒤 자리를 잡아요.",
    ],
    note="원판과 풀리는 평평한 뒷면을, 팔은 창이 난 앞면을 바닥에 놓고 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         "핀과 홈 벽에 양초를 문질러 미끄럽게 해요(필요할 때만 써요). 홈이 뻑뻑하면 핀이 고리 끝에서 벽에 걸려 멈출 수 있어요. "
         "핀이 홈에서 뻑뻑하면 핀을 사포로 살짝 다듬어요. 고무줄이 헐거우면 더 짧은 고무줄로 바꿔요(더 짧은 것도 준비물에 있어요). 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 도구 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수의 최솟값(굽히는 방향을 15 도씩 돌려 가며). mm 세제곱"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def column_stress(m, cx, cy, r_cut, z0, z1, force, z_force):
    """세워 뽑은 기둥(핀·손잡이 자리)을 z 0.5 mm 마다 실제 입체에서 잘라, (cx, cy) 둘레 r_cut 안의 단면으로
    z_force 에서 옆으로 force 뉴턴을 받을 때의 층 사이 굽힘 응력(메가파스칼) 가장 큰 값"""
    best = None
    z = z0 + 0.25
    while z <= z1 - 0.25:
        sl = K.D.man_slice(m, z).intersection(circ(r_cut, cx, cy, 64))
        comp = [q for q in _slices(sl) if q.area > 0.5]
        if comp:
            q = unary_union(comp)
            sig = force * abs(z_force - z) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, z)
        z += 0.5
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 바로 아래 층(tol 둘레 넓힘: 45도 안팎까지는 받침 없이 쌓임) 밖으로 나온 부분의 가장 넓은 폭 = 공중에 걸친 다리 길이(mm).
    0 이면 공중에 뜬 곳이 없음. 입체를 0.4 mm 마다 실제로 잘라 잼"""
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def desk_slab():
    """옆으로 세운 무대가 놓인 책상(바닥판 끝 x = −120 이 책상에 닿음)"""
    return _box3(-220.0, -120.0, -60.0, 240.0, -60.0, 120.0)


def statics(dO=(0.0, 0.0), dP=(0.0, 0.0), dQ=(0.0, 0.0)):
    return {"원판 축 꼬치": o_skewer(*dO), "받침축 꼬치": p_skewer(*dP), "풀리 축 꼬치": q_skewer(*dQ),
            "받침축 고리": p_ring().translate((dP[0], dP[1], 0.0)), "풀리 고리": q_ring().translate((dQ[0], dQ[1], 0.0)),
            "고무줄": band_solid(), "뒤판": board_slab(), "바닥판": base_slab()}


def psi_of(theta):
    return theta * R_BD / R_BP


def check():
    rows = []
    sm = sims()
    st = {k: sim_stats(v) for k, v in sm.items()}
    # 1 자리
    names = [K.name_of(*O), K.name_of(*P), K.name_of(*Q)]
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(원판 축 {HOLE_O}, 받침축 {HOLE_P}, 풀리 축 {HOLE_Q}), 원판 축과 받침축이 한 줄(같은 높이)",
                      names == [HOLE_O, HOLE_P, HOLE_Q] and abs(O[1] - P[1]) < 1e-9,
                      f"{', '.join(names)} / 축 사이 {D:g} mm(모델 {M_D:g}), 원판 축은 모델 자리에서 {math.hypot(O[0] - M_O[0], O[1] - M_O[1]):.1f} mm, "
                      f"받침축은 {math.hypot(P[0] - M_P[0], P[1] - M_P[1]):.1f} mm 옮김"))
    # 2 원본 치수(입체를 잘라 잼)
    dsl = K.D.man_slice(disk_local(), 1.0)
    r_disk = max(math.hypot(x, y) for g in _slices(dsl) for x, y in g.exterior.coords)
    psl = K.D.man_slice(disk_local(), (AZ0 + PIN_Z1) / 2)
    pin = _slices(psl)
    crank = math.hypot(pin[0].centroid.x, pin[0].centroid.y) if len(pin) == 1 else -1.0
    fe, ch = feasible_region()
    cl = loop_line()
    w_ch = 2 * max(cl.distance(Point(x, y)) for g in _slices(ch) for r_ in [g.exterior] + list(g.interiors) for x, y in r_.coords)
    xs = [x for g in _slices(ch) for x, y in g.exterior.coords]
    a_meas = (max(xs) - min(xs)) / 2 - R_E - GW / 2
    asl = K.D.man_slice(arm_local(), (AZ0 + AF0) / 2)
    outer = max(_slices(asl), key=lambda g: g.area)
    seg = LineString([(-D - A_H, 0.0), (-D + A_H, 0.0)])
    rim_meas = min(seg.distance(Point(x, y)) for x, y in outer.exterior.coords if x < -D - A_H - 1) - R_E - GW / 2
    ok2 = (abs(r_disk - DISK_R) < 0.05 and abs(crank - C_R) < 0.02 and abs(pin_radius_real() - PIN_D / 2) < 0.02 and abs(w_ch - GW) < 0.05
           and abs(a_meas - A_H) < 0.05 and abs(rim_meas - RIM) < 0.05 and abs(A_H + R_E - C_R) < 1e-9)
    rows.append(K.row("원본 치수와 같음: 원판 반지름 50, 크랭크 반지름 37.5, 홈 곧은 반길이 21.25 + 끝 반원 16.25 = 크랭크 반지름(닫힘 조건), 바깥 테 5.75 (만든 입체를 잘라서 잼)", ok2,
                      f"원판 반지름 {r_disk:.2f}, 핀 중심이 원판 축에서 {crank:.2f}, 핀 반지름 {pin_radius_real():.2f}, 홈 폭 {w_ch:.2f}(모델 {M_GW:g}), "
                      f"곧은 반길이 {a_meas:.2f}, 바깥 테 {rim_meas:.2f}, 곧은 반길이 + 끝 반원 = {A_H + R_E:g}"))
    # 3 움직임: 시간 흉내(관성·무게·마찰·틈)로 갈림에서 어느 길로 가는지
    h1, h2 = st[("hang", 1)], st[("hang", -1)]
    dt_ = dyn_table()
    slow = {k: v for k, v in dt_.items() if k[0] in SLOW_RPS and k[6] == "A"}
    bad_s = [k for k, v in slow.items() if "B" in v["verdict"] or not (-15.5 < v["lo"] and v["hi"] < 15.5)]
    pk3 = max(v["peak"] for k, v in slow.items() if k[2] == 0.3)
    pk5 = max(v["peak"] for k, v in slow.items() if k[2] == 0.5)
    rows.append(K.row("천천히 돌리면(손잡이 4초·2초에 한 바퀴) 핀이 갈림에서 늘 모델 길로 감: 팔의 관성·무게, 받침축 마찰 0.3·0.5 × 홈 벽 마찰 0.3·0.5, 두 방향, "
                      f"옆으로 세운 무대가 기운 {abs(STAGE_TILT):.1f}도(양쪽), 계산 설정 두 가지로 시간에 따라 3바퀴 흉내(반 바퀴마다 모델 길·반대 길 중 가까운 쪽을 봄)",
                      not bad_s,
                      f"{len(slow)}가지 모두 반 바퀴마다 모델 길, 팔 각 {min(v['lo'] for v in slow.values()):+.1f} ~ {max(v['hi'] for v in slow.values()):+.1f}도"
                      if not bad_s else f"반대 길: {bad_s[:4]}"))
    rec = {k: v for k, v in dt_.items() if k[6] == "B"}
    bad_r = [k for k, v in rec.items() if "B" in v["verdict"][1:]]
    late = [k for k, v in rec.items() if v["verdict"][0] == "B"]
    rows.append(K.row("잘못 든 길에서 돌아옴: 팔이 반대 길에 멈춘 채(원판 90도) 천천히 다시 돌리면 늦어도 두 번째 갈림에서 모델 길로 돌아오고 그 뒤로 그대로 감(위와 같은 조합). "
                      "학생 글도 「한두 번 갈림을 지나면」",
                      not bad_r and "한두 번 갈림" in " ".join(GUIDE["steps"]),
                      f"{len(rec)}가지 중 {len(rec) - len(late)}가지는 첫 갈림에서, 나머지 {len(late)}가지"
                      f"({'·'.join(sorted(set(('시계' if k[3] < 0 else '반시계') + f' 홈 벽 마찰 {k[2]:g}' for k in late)))})는 두 번째 갈림에서 모델 길" if not bad_r
                      else f"못 돌아옴: {bad_r[:4]}"))
    fast = {k: v for k, v in dt_.items() if k[0] in FAST_RPS}
    nf_b = sum("B" in v["verdict"] for v in fast.values())
    hit = wrong_hit_angle()
    g_all = " ".join(GUIDE["steps"])
    rows.append(K.row("빠르게 돌릴 때(손잡이 1초에 1·2.5바퀴): 팔이 제 기세로 갈림을 넘어 반대 길로 들기도 함. 반대 길에서는 팔이 바닥판 벽에 부딪힘. "
                      "그래서 학생 글에 천천히 돌리라고, 부딪히면 반대로 조금 돌렸다가 천천히 다시 돌리라고 적음",
                      nf_b > 0 and hit is not None and "천천히" in g_all and "바닥판" in g_all and "반대로 조금" in g_all,
                      f"빠르게 {len(fast)}가지 중 {nf_b}가지가 반대 길로 듦(같은 조건도 계산 설정에 따라 갈림 — 빠를 때는 운에 맡겨짐), "
                      f"반대 길은 팔이 {max(abs(phi_branch(a_ / 2.0, True)) for a_ in range(720)):.0f}도까지 흔들리는데 {hit:.0f}도에서 바닥판에 닿음"))
    rows.append(K.row("천천히 돌릴 때 핀이 홈 벽을 미는 힘: 홈 벽 마찰 0.3 이면 갈림에서 덜컥하는 정도, 0.5 면 먼 끝에서 핀이 바깥 벽에 박히듯 걸릴 수 있어 "
                      "학생 글에 홈과 핀에 양초를 문질러 미끄럽게 하라고 적음",
                      pk3 < 10.0 and "양초" in GUIDE["note"],
                      f"가장 센 순간 힘: 홈 벽 마찰 0.3 에서 {pk3:.1f} 뉴턴, 0.5 에서 {pk5:.1f} 뉴턴(벽을 아주 단단한 용수철로 셈한 순간 값)"))
    up = dyn_run(0.25, 1, 0.3, 0.3, 0.0, mode="upright")
    rows.append(K.row("무대를 옆으로 세운 까닭: 같은 시간 흉내를 똑바로 세운 무대(팔 무게가 고리를 아래로 누름)로 하면 천천히 돌려도 먼 끝에서 반대 길로 들어 팔이 40도 넘게 흔들림",
                      "B" in up["verdict"] and up["hi"] > 30.0,
                      f"똑바로 세우면 반 바퀴마다 {up['verdict']}(A 모델 길, B 반대 길), 팔 각 {up['lo']:+.1f} ~ {up['hi']:+.1f}도. "
                      f"(참고: 무게가 가운데로 끈다고 놓은 준정적 따라가기는 {h1['lo']:+.1f} ~ {h1['hi']:+.1f}도)"))
    mn = motion_numbers()
    rows.append(K.row("불규칙 흔들림의 숫자(모델 식, 축 사이 80): 가는 데와 오는 데 원판 각이 다르고 빠르기가 고르지 않음, 학생 글의 숫자와 같음",
                      abs(mn["span1"] + mn["span2"] - 360) < 1e-6 and mn["span1"] > 200 and mn["span2"] < 160 and f"약 {mn['span1']:.0f}도" in GUIDE["principle"],
                      f"팔 {mn['lo']:+.2f} ~ {mn['hi']:+.2f}도(설계표 D 78 에서 15.8), 가장 왼쪽은 원판 {mn['th_lo']:.1f}도, 가장 오른쪽은 {mn['th_hi']:.1f}도: "
                      f"가는 데 {mn['span1']:.1f}도, 오는 데 {mn['span2']:.1f}도. 원판 1도에 팔 {mn['s_min']:+.3f}({mn['th_smin']:.0f}도) ~ {mn['s_max']:+.3f}({mn['th_smax']:.0f}도), "
                      f"고리 끝에서 {mn['s0']:+.3f}(0도), {mn['s180']:+.3f}(180도)"))
    # 4 꼬치 놀음 ±0.3
    PL = 0.3
    worst_dev, worst_gap, nrun = 0.0, 9e9, 0
    errs = []
    for dO in ((PL, 0.0), (-PL, 0.0), (0.0, PL), (PL, PL), (-PL, -PL)):
        for dP in ((PL, 0.0), (-PL, 0.0), (0.0, -PL), (PL, -PL), (-PL, PL)):
            for dr in (1, -1):
                try:
                    sq = simulate("hang", dr, 2, dO=dO, dP=dP, hang_band=hang_band(0.5))
                except RuntimeError as e:
                    errs.append(f"{dO}{dP}: {e}")
                    continue
                v = sim_stats(sq)
                nrun += 1
                worst_dev = max(worst_dev, v["dev_a_split"])
                worst_gap = min(worst_gap, v["near_b"] - v["dev_a_split"])
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나도(원판 축 5가지, 받침축 5가지, 두 방향을 모두 짝지음: 두 축이 서로 반대로 어긋나 축 사이가 0.6 mm 달라지는 것까지) 핀이 홈에 늘 들어가고 같은 길로 감",
                      not errs and worst_gap > 1.0 and worst_dev < 4.0,
                      (f"{nrun}가지 모두 따라감, 모델 길과 차이 가장 큼 {worst_dev:.2f}도, 반대 길보다 모델 길에 {worst_gap:.2f}도 이상 더 가까움" if not errs else "; ".join(errs[:3]))))
    # 5 부품 겹침(여러 자세, 쌍마다 따로)
    seq = sm[("hang", 1)]
    per = 720
    st0 = statics()
    worst, where, npair = 0.0, "", 0
    sn = list(st0)
    for i_, a_ in enumerate(sn):
        for b_ in sn[i_ + 1:]:
            if {a_, b_} == {"뒤판", "바닥판"}:          # 무대 한 덩이
                continue
            v = _vol(st0[a_], st0[b_])
            npair += 1
            if v > worst:
                worst, where = v, f"{a_}와 {b_}"
    gap_pin = 9e9
    for k in range(per, per * 2, 20):
        th, ph = seq[k][0], seq[k][1]
        dyn = {"원판": disk_solid(th), "팔": arm_solid(ph), "풀리": pulley_solid(psi_of(th)), "손잡이 꼬치": handle_solid(psi_of(th))}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:]] + list(st0.items())
            for b_, m_ in others:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({th % 360:.0f}도)"
        gap_pin = min(gap_pin, _dist(dyn["원판"], dyn["팔"], 5.0))
    rows.append(K.row(f"부품끼리 겹침 0: 원판·팔·풀리·손잡이와 꼬치·고리·고무줄·뒤판·바닥판, 맞닿는 것도 쌍마다 따로 ({npair}쌍, 원판 한 바퀴 36자세, 팔은 따라가기 자세)",
                      worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip() + f", 원판(핀)과 팔 사이 가장 가까이 {gap_pin:.2f} mm"))
    # 6 힘·끼임
    fs = force_summary()
    caps = {(mu, t0): belt_capacity(mu, t0)[0] for mu in MU_LIST for t0 in (T0_MIN, T0_MAX)}
    margin = min(caps[(k[0], k[3])] / v["T"] for k, v in fs.items())
    kN = max(fs, key=lambda k: fs[k]["N"])
    Tmax = max(v["T"] for v in fs.values())
    rows.append(K.row("안 끼임(천천히 도는 모델 길을 따라, 핀이 힘이 덜 드는 벽을 민다고 놓은 준정적 셈): 마찰 0.3·0.5, 두 방향, 천천히·1초에 한 바퀴, 고무줄 당김 1·5 뉴턴 모두에서 핀이 홈 벽을 미는 힘이 한 바퀴 내내 정해짐(팔의 무게·관성·받침축 마찰을 이기는 벽이 늘 있음), "
                      "고무줄이 헛돌지 않고 줄 수 있는 돌림힘이 원판을 막는 돌림힘의 1.5배 이상",
                      all(math.isfinite(v["N"]) for v in fs.values()) and margin >= 1.5,
                      f"핀 힘 가장 큼 {fs[kN]['N']:.2f} 뉴턴(원판 {fs[kN]['at']:.0f}도, 핀이 미는 방향과 팔이 도는 방향 사이 {fs[kN]['pa_at']:.0f}도), "
                      f"원판을 막는 돌림힘 가장 큼 {Tmax:.1f} 뉴턴밀리미터, 고무줄이 줄 수 있는 돌림힘의 여유 {margin:.1f}배 이상"))
    am = arm_mass()
    hf = max((v["T"] * R_BP / R_BD + 0.5 * K.SKEWER_D / 2 * 2 * k[3]) / HANDLE_R for k, v in fs.items())
    rows.append(K.row("손 힘: 손잡이를 미는 힘이 2 뉴턴 아래(고무줄 당김 5 뉴턴·마찰 0.5 로 풀리 받침 마찰까지 넣음)", hf < 2.0,
                      f"가장 큼 {hf:.2f} 뉴턴, 팔 무게 {am['m']:.0f} 그램(꽉 채움으로 셈), 손잡이 {SPEED_RATIO:.2f}바퀴에 원판 한 바퀴"))
    # 7 앞뒤 쌓기·빠짐
    tilt = (K.TURN_D - K.SKEWER_D) / AZ1
    reach = max(math.hypot(x, y) for x, y in arm_outline().exterior.coords)
    pin_near = D - C_R
    back_far = TIP_GAP * reach / pin_near
    engage = PIN_Z1 - AZ0
    ok7 = (abs(disk_solid(0).bounding_box()[2]) < 1e-9 and DZ1 < AZ0 and PIN_Z1 < AF0 and P_RING_Z0 - AZ1 >= 0.3 and P_RING_Z0 + RING_T <= P_FRONT - 0.5
           and Q_RING_Z0 + RING_T <= Q_FRONT - 0.5 and back_far < GAP_DA and engage - tilt * (D + C_R) >= 3.0 and O_HOLE_Z1 >= O_FRONT + 0.3)
    rows.append(K.row("앞뒤 쌓기와 빠짐: 원판 뒷면·팔 받침 통·풀리가 뒤판에 닿고, 팔은 받침축 고리가 앞을 막아 핀에서 앞으로 못 빠짐. 팔이 놀음만큼 기울어도 핀이 홈에 3 mm 이상 걸려 있고, "
                      "뒤로 기울면 핀 끝이 바닥 층에 먼저 닿아 팔이 원판에 안 닿음",
                      ok7,
                      f"원판 0~{DZ1:g}(핀 끝 {PIN_Z1:g}), 팔 {AZ0:g}~{AZ1:g}(홈 바닥 {AF0:g}), 받침축 고리 {P_RING_Z0:g}~{P_RING_Z0 + RING_T:g}(꼬치 끝 {P_FRONT:g}), "
                      f"풀리 0~{PZ1:g}, 고리 {Q_RING_Z0:g}~{Q_RING_Z0 + RING_T:g}(꼬치 끝 {Q_FRONT:g}). 팔 기울기 {math.degrees(tilt):.2f}도: 핀이 홈에 {engage:g} mm 들어가 "
                      f"가장 먼 핀 자리에서도 {engage - tilt * (D + C_R):.1f} mm 걸림, 뒤로 기울 때 팔 끝이 {back_far:.2f} mm 까지만 내려옴(원판과 틈 {GAP_DA:g}). "
                      f"원판 축 꼬치는 막힌 구멍 {O_HOLE_Z1:g} mm 에 {O_FRONT:g} mm 들어감"))
    # 8 고무줄
    L = band_len()
    stretch = (L / BAND_NAT - 1) * 100
    wrap = math.degrees(wrap_small())
    gap_dq = math.hypot(O[0] - Q[0], O[1] - Q[1]) - DISK_R - PUL_R
    rows.append(K.row("고무줄 벨트: 홈 깊이 2 mm 이상, 늘어난 정도 10~40 퍼센트, 작은 풀리 감긴 각 120도 이상, 원판과 풀리 사이 틈 2 mm 이상",
                      G_DEPTH >= 2.0 and 10 <= stretch <= 40 and wrap >= 120 and gap_dq >= 2.0,
                      f"홈 깊이 {G_DEPTH:g}, 고무줄 길 {L:.0f} mm(사 오는 고무줄 둘레 {BAND_NAT:g}), 늘어남 {stretch:.0f} 퍼센트, 감긴 각 {wrap:.0f}도, 두 바퀴 사이 {gap_dq:g} mm"))
    # 9 손잡이
    hg, hf2 = 9e9, 9e9
    desk = desk_slab()
    others_s = list(st0.values()) + [desk]
    for k in range(per, per * 2, 20):
        th, ph = seq[k][0], seq[k][1]
        psi = psi_of(th)
        hx, hy = handle_xy(psi)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
        free = cyl(K.SKEWER_D / 2, PZ1 + 0.5, HANDLE_TIP, hx, hy, 24)
        for o in others_s + [disk_solid(th), arm_solid(ph), pulley_solid(psi)]:
            hg = min(hg, _dist(finger, o, 30.0))
        for o in others_s + [disk_solid(th), arm_solid(ph)]:
            hf2 = min(hf2, _dist(free, o, 30.0))
    hs_ = column_stress(pulley_local(), HANDLE_R, 0.0, HANDLE_PAD + 1.0, HANDLE_BOT, PZ1, 10.0 * (HANDLE_TIP - PZ1) / HANDLE_DEPTH, HANDLE_BOT)
    rows.append(K.row("손잡이: 풀리 축에서 18 mm 이상, 구멍 깊이 8 mm 이상, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 "
                      "다른 부품·뒤판·바닥판·책상에서 12 mm 이상(36자세), 꼬치가 무엇에도 안 닿음, 손잡이 자리 층 사이 응력 12 메가파스칼 미만(옆으로 10 뉴턴)",
                      HANDLE_R >= 18 and HANDLE_DEPTH >= 8 and HANDLE_TIP <= 60 and hg >= 12.0 and hf2 >= 0.5 and hs_ is not None and hs_[0] < 12.0,
                      f"구멍이 축에서 {HANDLE_R:g} mm, 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HANDLE_BOT:g}), 꼬치 끝 {HANDLE_TIP:g} mm, 손가락과 가장 가까운 것 {hg:.1f} mm, "
                      f"꼬치와 {hf2:.1f} mm, 응력 {hs_[0]:.2f} 메가파스칼"))
    ps_ = column_stress(disk_local(), C_R, 0.0, PIN_D / 2 + 0.3, DZ1, PIN_Z1, 10.0, PIN_Z1)
    rows.append(K.row("핀 굵기: 세워 뽑은 핀 끝을 옆으로 10 뉴턴 밀어도 층 사이 응력 12 메가파스칼 미만(실제 핀 힘은 1 뉴턴 아래)", ps_ is not None and ps_[0] < 12.0,
                      f"가장 센 곳 {ps_[0]:.2f} 메가파스칼(원판 뒷면에서 {ps_[1]:.1f} mm), 핀 지름 {PIN_D:g}, 길이 {PIN_Z1 - DZ1:g}"))
    # 10 조립 경로
    th0, ph0 = seq[per][0], seq[per][1]
    ds, ar, pu = disk_solid(th0), arm_solid(ph0), pulley_solid(psi_of(th0))
    sk = statics()
    p1 = max(_vol(ds.translate((0, 0, dz)), sk["원판 축 꼬치"]) for dz in (40.0, 20.0, 10.0, 5.0, 0.0))
    p2 = max(max(_vol(pu.translate((0, 0, dz)), sk["풀리 축 꼬치"]), _vol(pu.translate((0, 0, dz)), ds)) for dz in (40.0, 20.0, 10.0, 0.0))
    p3 = max(max(_vol(ar.translate((0, 0, dz)), m_) for m_ in (ds, sk["받침축 꼬치"], sk["원판 축 꼬치"], pu, sk["풀리 축 꼬치"]))
             for dz in (40.0, 25.0, 15.0, 10.0, 8.0, 6.0, 4.0, 2.0, 0.0))
    p4 = max(max(_vol(sk["받침축 고리"].translate((0, 0, dz)), ar), _vol(sk["풀리 고리"].translate((0, 0, dz)), pu)) for dz in (20.0, 10.0, 0.0))
    p5 = max(max(_vol(handle_solid(psi_of(th0)).translate((0, 0, dz)), m_) for m_ in (pu, ar, ds)) for dz in (40.0, 20.0, 8.0, 0.0))
    pmax = max(p1, p2, p3, p4, p5)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 원판을 앞에서 꼬치에 ② 풀리 ③ 팔을 앞에서 받침축에 끼우며 핀을 홈에(팔이 뒤로 오는 내내 핀이 홈 안) ④ 고리 둘 ⑤ 손잡이",
                      pmax < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {pmax:.4f} 세제곱 mm (원판 {p1:.3f}, 풀리 {p2:.3f}, 팔 {p3:.3f}, 고리 {p4:.3f}, 손잡이 {p5:.3f})"))
    # 11 살 두께
    walls = {"원판 판": K.D.thin_area(disk_plan()), "팔 홈 층": K.D.thin_area(arm_groove_plan()), "팔 바닥 층": K.D.thin_area(arm_floor_plan()),
             "풀리 판": K.D.thin_area(pulley_plan())}
    nums = {"홈 바깥 테": RIM, "섬 반지름": R_E - GW / 2, "바닥 층": FLOOR_T, "원판 축 구멍 막힌 끝": DZ1 - O_HOLE_Z1, "받침 통": BOSS_R - K.TURN_D / 2,
            "원판 고무줄 홈 날": G_FL, "원판 테": DISK_R - G_DEPTH - RIM_IN, "풀리 테": PUL_ROOT - PUL_RIM_IN, "풀리 손잡이 구멍 막힌 끝": HANDLE_BOT,
            "손잡이 구멍 둘레": HANDLE_PAD + 1.0 - K.FIT_D / 2, "창 옆 바닥": R_OUT - R_E - WIN_W / 2}
    rows.append(K.row("살 두께 2 mm 이상: 평면 모양마다 2 mm 보다 얇은 곳 넓이 0, 높이 방향 살도 2 mm 이상", max(walls.values()) < 0.05 and min(nums.values()) >= 2.0,
                      ", ".join(f"{k} 얇은 곳 {v:.2f} 제곱 mm" for k, v in walls.items()) + " / " + ", ".join(f"{k} {v:.2f}" for k, v in nums.items())))
    # 12 STL·출력판
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    bbs = {p["file"]: p["make"]().bounding_box() for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥이 z 0",
                      all(wt.values()) and all(max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bbs.values()),
                      ", ".join(f"{k[4:-4]} {'예' if v else '아니오'}({max(bbs[k][3] - bbs[k][0], bbs[k][4] - bbs[k][1]):.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k[4:-4]} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items()) + " — 원판 축 구멍의 막힌 끝이 다리예요"))
    # 13 꼬치
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 60 mm 이내, 외팔 40 mm 이하",
                      all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(P_FRONT, Q_FRONT, O_FRONT, HANDLE_TIP) <= 60 and max(P_FRONT, Q_FRONT, O_FRONT) <= 40,
                      f"원판 축 {O_SK}(앞 {O_FRONT:g}), 받침축 {P_SK}(앞 {P_FRONT:g}), 풀리 축 {Q_SK}(앞 {Q_FRONT:g}), 손잡이 {HANDLE_SK}(끝 {HANDLE_TIP:g})"))
    bb_arm = [arm_solid(ph).bounding_box() for ph in (-16, 0, 16)]
    lo_x, hi_x = min(b[0] for b in bb_arm), max(b[3] for b in bb_arm)
    lo_y, hi_y = min(b[1] for b in bb_arm), max(b[4] for b in bb_arm)
    rows.append(K.row("뒤판 안: 팔이 가장 크게 흔들려도, 원판·풀리도 뒤판 가장자리 안", lo_x > -115 and hi_x < 115 and lo_y > K.BASE_TOP and hi_y < 173
                      and Q[0] - PUL_R > -115 and O[1] - DISK_R > K.BASE_TOP,
                      f"팔 가로 {lo_x:.0f}~{hi_x:.0f}, 세로 {lo_y:.0f}~{hi_y:.0f}, 원판 세로 {O[1] - DISK_R:g}~{O[1] + DISK_R:g}, 풀리 가로 {Q[0] - PUL_R:g}부터"))
    # 14 학생 글
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(s_ in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_DISK = ("#cfe5ff", "#1d4ed8")
C_PUL = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
C_BAND = ("#4b5563", "#111827")


def TR(g):
    """무대를 옆으로 세운 모습(반시계 90도): 뒤판 (x, y) 가 (−y, x)"""
    return affinity.rotate(g, 90.0, origin=(0, 0))


def TP(x, y):
    return -y, x


def disk2d(th):
    g = affinity.rotate(disk_plan().difference(K.turn_hole()), th, origin=(0, 0))
    return affinity.translate(g, *O)


def pin2d(th):
    return circ(PIN_D / 2, *pin_xy(th), 32)


def pulley2d(psi):
    g = affinity.rotate(pulley_plan().difference(K.turn_hole()).difference(K.fit_hole(HANDLE_R, 0.0)), psi, origin=(0, 0))
    return affinity.translate(g, *Q)


def arm2d(ph, plan=None):
    g = arm_outline() if plan is None else plan
    return affinity.translate(affinity.rotate(g, ph, origin=(0, 0)), *P)


def ring2d(x, y):
    return circ(K.RING_OD / 2, x, y, 48).difference(circ(K.RING_D / 2, x, y, 32))


def side_sec(m, y_cut):
    """뒤판 y = y_cut 에서 자른 모습: (뒤판 x, 앞뒤 z)"""
    return K.D.man_slice(m.translate((0.0, -y_cut, 0.0)).rotate((-90.0, 0.0, 0.0)), 0.0)


def _swap(g):
    """(뒤판 x, z) 를 (z, 뒤판 x) 로: 옆으로 세운 무대를 오른쪽 옆에서 본 자름면(가로 = 앞뒤, 세로 = 높이)"""
    return affinity.affine_transform(g, [0, 1, 1, 0, 0, 0])


def _fig_pose():
    seq = sims()[("hang", 1)]
    k = 720 + int(round(TH_FIG / 0.5))
    return seq[k][0] % 360.0, seq[k][1]


def _board_turned(f):
    f.path(TR(box(-115.0, 3.0, 115.0, 173.0)), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(TR(box(-120.0, 0.0, 120.0, K.BASE_TOP)), "#d8c09a", "#9a7b4f", 1.0)
    for cn in K.COLS:
        for j in range(K.ROWS):
            x, y = K.hole(f"{cn}{j + 1}")
            f.path(TR(circ(K.FIT_D / 2, x, y, 24)), "#fff8ec", "#b08d5c", 0.6)
    for cn in K.COLS:
        x, _ = K.hole(f"{cn}1")
        f.text(-176.0, x - 1.2, cn, "n", "end")
    for j in range(K.ROWS):
        _, y = K.hole(f"A{j + 1}")
        f.text(-y, 117.0, str(j + 1), "n")
    f.line(-190.0, -120.0, 12.0, -120.0, "dim")


def draw():
    out = []
    th, ph = _fig_pose()
    psi = psi_of(th)
    mn = motion_numbers()
    f = K.Fig(940, 1400)
    f.text(20, 28, f"{NO:03d} {NAME} — 무대를 옆으로 세워 앞에서 본 모습(왼쪽)과 8번 줄을 자른 모습(오른쪽)", "h", "start", px=True)
    sc = 2.6
    oy = 70 + 126 * sc
    f.at(24 + 180 * sc, oy, sc)
    _board_turned(f)
    f.path(TR(band_plan()), C_BAND[0], C_BAND[1], 0.8)
    f.path(TR(pulley2d(psi)), C_PUL[0], C_PUL[1], 1.1)
    f.path(TR(disk2d(th)), C_DISK[0], C_DISK[1], 1.1, 0.95)
    for e in (mn["lo"], mn["hi"]):
        f.path(TR(arm2d(e)), "none", "#d97706", 1.0, 1.0, "5 3")
    f.printed(TR(arm2d(ph)), 0.9)
    f.path(TR(arm2d(ph, channel_plan())), "none", "#b45309", 0.8, 1.0, "3 2")
    f.path(TR(arm2d(ph, windows_plan())), "#ffffff", "#b45309", 0.7)
    f.path(TR(pin2d(th).intersection(arm2d(ph, windows_plan()))), "#1d4ed8", "#1e3a8a", 0.6)
    f.path(TR(ring2d(*P)), C_RING[0], C_RING[1], 1.0)
    f.path(TR(ring2d(*Q)), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_xy(psi)
    f.path(TR(circ(HANDLE_R, *Q, 96)), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(TR(circ(K.SKEWER_D / 2 + 0.3, hx, hy, 32)), C_SK[0], C_SK[1], 1.2)
    for nm, (x, y) in ((HOLE_O, O), (HOLE_P, P), (HOLE_Q, Q)):
        wx, wy = TP(x, y)
        f.skewer_end(wx, wy, name=nm, dy=-9.0)
    wq = TP(*Q)
    f.arc_arrow(wq[0], wq[1], 33.0, 200, 250)
    wo = TP(*O)
    f.arc_arrow(wo[0], wo[1], 56.0, 200, 240)
    lx = 14.0
    pP = TP(*P)
    f.label(pP[0], pP[1] + 3.5, lx, 104, f"받침축 {HOLE_P}", "start")
    f.label(*TP(P[0] - 30, P[1] + 30 * math.tan(math.radians(ph))), lx, 74, "고리 홈 팔", "start")
    pin_vis = TR(pin2d(th).intersection(arm2d(ph, windows_plan())))
    pv = pin_vis.centroid if not pin_vis.is_empty else Point(*TP(*pin_xy(th)))
    f.label(pv.x, pv.y, lx, 44, "창으로 보이는 핀", "start")
    f.label(*TP(O[0] + 44 * math.cos(math.radians(-60)), O[1] + 44 * math.sin(math.radians(-60))), lx, 10, "크랭크 핀 원판", "start")
    tb = TR(band_plan()).intersection(box(-60, -200, 20, 200))
    f.label(tb.representative_point().x, tb.representative_point().y, lx, -34, "고무줄 벨트", "start")
    f.label(*TP(Q[0] + 20, Q[1] - 15), lx, -66, "풀리", "start")
    f.label(*TP(hx, hy), lx, -92, "손잡이 꼬치", "start")
    f.text(-96, -127, "책상(A줄 쪽이 아래, 바닥판이 오른쪽 벽)", "s")
    # 오른쪽: 자른 모습(가로 = 앞뒤 z, 세로 = 무대 높이)
    f.at(690, oy, sc)
    f.text(640, 62, "8번 줄을 자른 모습(오른쪽이 앞)", "t", "start", px=True)
    for g_ in _slices(side_sec(board_slab(), O[1])):
        f.path(_swap(g_), "#e8d3b0", "#9a7b4f", 1.0)
    items = [(base_slab(), ("#d8c09a", "#9a7b4f")), (disk_solid(th), C_DISK), (pulley_solid(psi), C_PUL), (band_solid(), C_BAND), (o_skewer(), C_SK),
             (p_skewer(), C_SK), (q_skewer(), C_SK), (p_ring(), C_RING), (q_ring(), C_RING)]
    for m_, col in items:
        for g_ in _slices(side_sec(m_, O[1])):
            f.path(_swap(g_), col[0], col[1], 0.9)
    for g_ in _slices(side_sec(arm_solid(ph), O[1])):
        f.printed(_swap(g_), 0.95)
    f.label(P_RING_Z0 + RING_T, P[0] + 4, 42, 112, "받침 통, 고리", "start", "s")
    f.label((AZ0 + AZ1) / 2, P[0] - 62, 42, 66, "팔(홈은 뒤쪽)", "start", "s")
    f.label(5.0, O[0] + 25, 42, 30, "원판", "start", "s")
    f.label(4.25, O[0] + R_BD, 42, 80, "고무줄", "start", "s")
    f.label(6.0, Q[0] + 12, 42, -52, "풀리", "start", "s")
    f.label(Q_RING_Z0 + RING_T, Q[0], 42, -80, "고리", "start", "s")
    f.label(-3.0, -100.0, -14, -112, "뒤판", "end", "s")
    # 아래: 흔들림 그래프
    gy = oy + 128 * sc + 30
    f.text(20, gy, "원판 각(가로)에 따른 팔 각(세로): 손잡이를 시계 반대 방향으로 돌릴 때", "t", "start", px=True)
    gx0, gw, gh = 90, 780, 220
    gy0 = gy + 44 + gh / 2
    f.at(gx0, gy0, 1.0)
    sx, sy = gw / 360.0, (gh / 2) / 20.0
    for v in (-15, -10, -5, 0, 5, 10, 15):
        f.line(0, v * sy, gw, v * sy, "dim" if v == 0 else "lead")
        f.text(-6, v * sy - 4, f"{v:+d}" if v else "0", "s", "end")
    for a in range(0, 361, 45):
        f.line(a * sx, -gh / 2, a * sx, gh / 2, "lead")
        f.text(a * sx, -gh / 2 - 16, f"{a}", "s")
    thg, phg, _ = motion_table()
    phb = [phi_branch(t, True) for t in thg[::10]]
    f.polyline([(t * sx, max(-gh / 2, min(gh / 2, p_ * sy))) for t, p_ in zip(thg[::10], phb)], "#94a3b8", 1.0, "4 3")
    f.polyline([(t * sx, p_ * sy) for t, p_ in zip(thg[::5], phg[::5])], "#d97706", 2.2)
    seq = sorted(((r_[0] % 360.0, r_[1]) for r_ in sims()[("hang", 1)][720:1440]))
    f.polyline([(t * sx, p_ * sy) for t, p_ in seq[::4]], "#1d4ed8", 1.2, "3 2")
    f.line(mn["th_lo"] * sx, -gh / 2 + 10, mn["th_hi"] * sx, -gh / 2 + 10, "dim", True, True)
    f.text((mn["th_lo"] + mn["th_hi"]) / 2 * sx, -gh / 2 + 14, f"오른쪽으로 가요: 원판 {mn['span1']:.0f}도", "s")
    f.line(mn["th_hi"] * sx, gh / 2 - 10, 360 * sx, gh / 2 - 10, "dim", False, True)
    f.line(0, gh / 2 - 10, mn["th_lo"] * sx, gh / 2 - 10, "dim", True, False)
    f.text(mn["th_lo"] / 2 * sx, gh / 2 + 6, f"왼쪽으로 돌아와요: 앞뒤를 이어 원판 {mn['span2']:.0f}도", "s", "start")
    y_note = gy0 + gh / 2 + 40
    K.notes(f, y_note, [
        "가로 = 원판 각(핀이 맨 위, 받침축 쪽에 있을 때 0도, 시계 반대 방향으로 잼), 세로 = 팔 각(팔 아래 끝이 오른쪽으로 가면 +).",
        "주황 = 모델 식의 팔 각, 파랑 점선 = 실제 홈 윤곽 안에서 따라간 매단 팔(틈 때문에 조금 작아요), 회색 점선 = 핀이 고리 끝에서 반대 길로 들어갔다면.",
        "0도와 180도에서 두 길이 만나요(갈림). 천천히 돌리면 매단 팔은 늘 주황 길로 가요. 너무 빠르거나 무대를 똑바로 세우면 회색 길로 빠지기도 해요.",
        "앞 그림: 주황 빗금 = 팔(점선 주황 = 가장 왼쪽·오른쪽으로 흔들린 자리, 점선 안 = 뒤쪽 홈, 흰 줄 = 앞면 창), 파랑 = 원판, 초록 = 풀리, 검정 = 고무줄.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 구멍 이름). 무대는 A줄 쪽을 책상에 대고 옆으로 세워요. 손잡이 {SPEED_RATIO:.1f}바퀴에 원판 한 바퀴.",
    ], x=20)
    f.h = y_note + 5 * 18 + 16
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(940, 1100)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.6
    # ① 팔 뒷면(홈이 보임)
    f.text(20, 58, "① 고리 홈 팔: 뒷면(홈 쪽)", "t", "start", px=True)
    oy1 = 84 + 30 * s1
    f.at(30 + (D + A_H + R_OUT) * s1, oy1, s1)
    f.printed(arm_groove_plan(), 0.95)
    f.path(arm_floor_plan().intersection(channel_plan()), "#fde7c8", "#b45309", 0.6, 0.9)
    ab = arm_outline().bounds
    f.dimension(ab[0], -R_OUT - 5, ab[2], -R_OUT - 5, f"길이 {ab[2] - ab[0]:.1f}", (0, 14))
    f.label(-D + A_H + R_E, 0.0, -D + A_H + 30, 28, f"홈 폭 {GW:g}", "start", "s")
    f.label(-D - 6, -4.0, -D - 22, -16, "섬", "end", "s")
    f.label(0, BOSS_R, 4, 28, f"받침 통(높이 {AZ0:g})", "start", "s")
    # ② 팔 앞면(창)
    f.text(480, 58, "② 같은 팔: 앞면(창 쪽, 이 면을 바닥에 놓고 뽑아요)", "t", "start", px=True)
    f.at(480 + TAIL * s1 + 10, oy1, s1)
    g2 = affinity.scale(arm_floor_plan(), -1, 1, origin=(0, 0))
    f.printed(g2, 0.95)
    f.label(D, R_E, D + 8, 28, f"창 폭 {WIN_W:g}", "start", "s")
    f.label(D - STRAP_X, R_E, D - STRAP_X - 14, 30, f"띠 4곳(폭 {STRAP_W:g})", "end", "s")
    f.text(480, oy1 + R_OUT * s1 + 40, "창은 핀보다 좁아서 핀이 앞으로 빠지지 않아요. 띠가 섬을 바깥 테에 붙잡아요.", "s", "start", px=True)
    # ③ 팔 자른 모습
    y3 = oy1 + R_OUT * s1 + 74
    f.text(20, y3, "③ 팔을 길이 방향 가운데로 자른 모습(위가 앞, 아래가 뒤판 쪽)", "t", "start", px=True)
    s3 = 3.6
    f.at(30 + (D + A_H + R_OUT) * s3, y3 + 24 + AZ1 * s3, s3)
    for g_ in _slices(K.D.man_slice(arm_local().rotate((-90.0, 0.0, 0.0)), 0.0)):
        f.printed(g_, 0.95)
    f.text(-D, AZ1 + 1.5, f"바닥 층 {FLOOR_T:g}(창 자리는 비어요)", "s")
    f.text(20, y3 + 24 + AZ1 * s3 + 18, f"홈 깊이 {GROOVE_H:g}(뒤쪽이 열림). 자른 곳이 창을 지나서 섬이 떨어져 보이지만, 띠 네 곳이 섬을 붙잡아요.", "s", "start", px=True)
    f.text(BOSS_R + 2.0, AZ0 / 2, f"받침 통 {AZ0:g}", "s", "start")
    # ④ 원판
    y4 = y3 + 24 + AZ1 * s3 + 56
    s4 = 2.2
    f.text(20, y4, "④ 크랭크 핀 원판(뒷면이 바닥)", "t", "start", px=True)
    f.at(40 + DISK_R * s4, y4 + 30 + DISK_R * s4, s4)
    f.path(disk_plan().difference(K.turn_hole()), C_DISK[0], C_DISK[1], 1.1)
    f.path(circ(PIN_D / 2, C_R, 0.0, 32), "#1d4ed8", "#1e3a8a", 0.8)
    f.dimension(-DISK_R, -DISK_R - 4, DISK_R, -DISK_R - 4, f"지름 {2 * DISK_R:g}", (0, 14))
    f.dimension(0, 0, C_R, 0, f"{C_R:g}", (0, -5))
    f.label(C_R, PIN_D / 2, 32, 50, f"핀 지름 {PIN_D:g}", "start", "s")
    # ⑤ 가장자리 자른 모습
    s5 = 5.0
    f.text(300, y4, "⑤ 원판(왼쪽)과 풀리(오른쪽) 가장자리를 자른 모습", "t", "start", px=True)
    f.at(300 - 30 * s5, y4 + 40 + PIN_Z1 * s5, s5)
    for g_ in _slices(K.D.man_slice(disk_local().rotate((-90.0, 0.0, 0.0)), 0.0)):
        f.path(g_.intersection(box(30, -1, 52, 30)), C_DISK[0], C_DISK[1], 1.0)
    f.text(42, -5, f"고무줄 홈 깊이 {G_DEPTH:g}", "s")
    f.text(38, PIN_Z1 + 1.2, f"핀 끝 {PIN_Z1:g}", "s")
    f.text(C_R + PIN_D / 2 + 1.0, DZ1 + 1.2, f"두께 {DZ1:g}", "s", "start")
    f.at(560 - 12 * s5, y4 + 40 + PIN_Z1 * s5, s5)
    for g_ in _slices(K.D.man_slice(pulley_local().rotate((-90.0, 0.0, 0.0)), 0.0)):
        f.path(g_.intersection(box(12, -1, 29, 30)), C_PUL[0], C_PUL[1], 1.0)
    f.text(20, -5, f"손잡이 구멍 깊이 {HANDLE_DEPTH:g}", "s")
    f.text(20, PZ1 + 1.2, f"두께 {PZ1:g}", "s")
    # ⑥ 풀리
    f.text(690, y4 + 130, "⑥ 손잡이 풀리(뒷면이 바닥)", "t", "start", px=True)
    s6 = 2.6
    f.at(790, y4 + 160 + PUL_R * s6, s6)
    f.path(pulley_plan().difference(K.turn_hole()).difference(K.fit_hole(HANDLE_R, 0.0)), C_PUL[0], C_PUL[1], 1.1)
    f.dimension(-PUL_R, -PUL_R - 4, PUL_R, -PUL_R - 4, f"지름 {2 * PUL_R:g}", (0, 14))
    f.dimension(0, 0, HANDLE_R, 0, f"{HANDLE_R:g}", (0, 15))
    # 꼬치 표
    x0, y0 = 30, max(y4 + 30 + 2 * DISK_R * s4, y4 + 160 + 2 * PUL_R * s6 + 14) + 50
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 풀리 앞면의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(받침축 끝, 풀리 축 끝)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개.", "t", "start", px=True)
    f.text(x1, y0 + 74, f"더 살 것: 고무줄 1개(폭 3~5 mm, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm).", "t", "start", px=True)
    f.text(x1, y0 + 114, "필요하면: 더 짧은 고무줄 1개, 양초 조금.", "s", "start", px=True)
    f.text(x1, y0 + 96, f"늘이지 않고 납작하게 놓으면 길이 약 {BAND_NAT / 20:.0f} cm. 두 바퀴에 걸면 둘레 {band_len() / 10:.0f} cm 로 늘어나요.", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th, ph = _fig_pose()
    psi = psi_of(th)
    dk = disk2d(th)
    pu = pulley2d(psi)
    bd = band_plan()
    ar = arm2d(ph)
    rP, rQ = ring2d(*P), ring2d(*Q)
    hx, hy = handle_xy(psi)
    hd = circ(K.SKEWER_D / 2 + 0.6, hx, hy, 32)
    sks = [HOLE_O, HOLE_P, HOLE_Q]
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 잘라요({O_SK}, {Q_SK}, {P_SK}, {HANDLE_SK} mm 하나씩). 무대를 옆으로 돌려 놓아요. A줄이 책상에 닿아요.", text=[(-100, 150, "A줄이 아래")]),
        dict(cap=f"{HOLE_O} 에 {O_SK} mm, {HOLE_P} 에 {P_SK} mm, {HOLE_Q} 에 {Q_SK} mm 꼬치를 꽂아요.", sk=sks,
             stack=base_stack + [(f"앞 {P_FRONT:g}", P_FRONT, "gap")], stack_title=f"{HOLE_P} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="고무줄을 원판 홈에 걸고, 원판을 핀이 앞을 보게 원판 축 꼬치에 끼워요.", new=[dk, bd], sk_old=sks),
        dict(cap="풀리를 풀리 축 꼬치에 끼우고 고무줄을 풀리 홈에 걸어요. 꼬치 앞끝에 얇은 고리.", new=[pu, rQ], old=[dk, bd], sk_old=sks,
             stack=base_stack + [("풀리", PZ1, "new"), ("", RING_GAP, "gap"), ("얇은 고리", RING_T, "ring")], stack_title=f"{HOLE_Q} 꼬치 옆모습"),
        dict(cap="팔을 받침축에 끼우며 핀을 고리 홈에 넣어요. 꼬치 앞끝에 얇은 고리.", new=[ar, rP], old=[dk, bd, pu, rQ], sk_old=sks,
             stack=base_stack + [("팔", AZ1, "new"), ("", RING_GAP, "gap"), ("얇은 고리", RING_T, "ring")], stack_title=f"{HOLE_P} 꼬치 옆모습"),
        dict(cap=f"{HANDLE_SK} mm 꼬치를 풀리의 작은 구멍에 바닥에 닿을 때까지 꽂아요. 손잡이예요.", new=[hd], old=[dk, bd, pu, rQ, ar, rP], sk_old=sks),
        dict(cap="무대를 한 손으로 잡고 손잡이를 천천히(한 바퀴에 2초보다 느리게) 돌려요. 팔이 빨랐다 느렸다 하며 흔들려요.", old=[dk, bd, pu, rQ, ar, rP, hd], sk_old=sks,
             spin=[(Q[0], Q[1], 34.0, 120, 180)],
             arrows=[(P[0] - 120, P[1] + 24, P[0] - 120, P[1] - 24), (P[0] - 130, P[1] - 24, P[0] - 130, P[1] + 24)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(무대를 옆으로 세운 모습)", steps,
                        cols=("A", "U"), rows=(2, 15), turn=90, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞). 무대를 옆으로 세움(turn 90)"""
    th, ph = _fig_pose()
    psi = psi_of(th)
    return dict(
        turn=90,
        view=dict(az=-30, el=20, zoom=1.0),
        steps=[
            dict(text=f"꼬치를 표대로 잘라요: {O_SK} mm, {Q_SK} mm, {P_SK} mm, {HANDLE_SK} mm 하나씩이에요. "
                      "무대를 옆으로 돌려 놓아요. A줄 쪽이 책상에 닿고, 바닥판이 오른쪽 벽이 되고, T줄이 맨 위에 와요.", add=[]),
            dict(text=f"꼬치 셋을 뒤에서 꼭 끼워요. {HOLE_O} 에 {O_SK} mm(앞으로 {O_FRONT:g} mm), {HOLE_P} 에 {P_SK} mm(앞으로 {P_FRONT:g} mm), "
                      f"{HOLE_Q} 에 {Q_SK} mm(앞으로 {Q_FRONT:g} mm)예요.",
                 add=[dict(kind="skewer", len=O_SK, at=HOLE_O, solid=o_skewer()),
                      dict(kind="skewer", len=P_SK, at=HOLE_P, solid=p_skewer()),
                      dict(kind="skewer", len=Q_SK, at=HOLE_Q, solid=q_skewer())]),
            dict(text=f"고무줄을 원판 가장자리 홈에 걸어요. 원판의 평평한 뒷면이 뒤판 쪽, 핀이 앞을 보게 해서 막힌 구멍을 {HOLE_O} 꼬치에 끼우고 뒤판까지 밀어요.",
                 add=[dict(kind="print", file="098-disk.stl", solid=disk_solid(th)),
                      dict(kind="buy", label=f"고무줄(한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm)", solid=band_solid())]),
            dict(text=f"풀리를 손잡이 구멍이 앞을 보게 {HOLE_Q} 꼬치에 끼워 뒤판까지 밀어요. 고무줄을 늘여 풀리 홈에 걸고, 꼬치 앞끝에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="098-pulley.stl", solid=pulley_solid(psi)),
                      dict(kind="ring", t=2, solid=q_ring())]),
            dict(text=f"팔의 받침 통 구멍을 {HOLE_P} 꼬치에 끼워요. 홈이 있는 쪽이 뒤판 쪽이에요. 팔을 뒤판 쪽으로 밀면서 핀이 고리 홈에 들어가게 맞춰요. "
                      "앞면의 가는 창으로 핀이 보여요. 꼬치 앞끝에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="098-arm.stl", solid=arm_solid(ph)),
                      dict(kind="ring", t=2, solid=p_ring())]),
            dict(text=f"{HANDLE_SK} mm 꼬치를 풀리 앞면의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(psi))]),
            dict(text="다른 손으로 무대 위쪽 가장자리를 가볍게 눌러 잡고, 손잡이를 천천히(한 바퀴에 2초보다 느리게) 돌려요. 팔이 빨랐다 느렸다 하며 좌우로 흔들려요. "
                      "오른쪽으로 갈 때와 돌아올 때 빠르기를 견주어 봐요. 반대로도 돌려 봐요. 너무 빨리 돌려 팔이 크게 흔들리며 바닥판에 부딪히면, "
                      "손잡이를 반대로 조금 돌렸다가 천천히 다시 돌려요.", add=[]),
        ])
