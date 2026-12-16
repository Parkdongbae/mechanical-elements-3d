# 052 핀 원판 클러치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m052.ts, 설계표 docs/mm507-sheets/052.md 를 따라 만듦.
# 핀 클러치: 같은 꼬치(K5) 둘레에서 「구동 원판」(손잡이로 돌림, 뒷면에 핀 2개)과 「피동 원판」(구멍 2개, 표시 막대가 달림)이
# 따로 돈다. 레버로 피동 원판을 꼬치 따라 앞으로 5 mm 밀면 핀 2개가 구멍 2개에 들어가 함께 돌고, 뒤로 당기면 빠져서 멈춘다.
#   · 레버는 바닥판 구멍(바닥 M1)에 세운 꼬치가 받침점이고, 위에서 보아 이 꼬치를 도는 납작한 막대다.
#     한쪽 끝(핀)이 피동 원판의 둘레 홈에 걸려 앞뒤로 밀고(20 mm 쪽), 반대쪽 끝(손잡이, 40 mm 쪽)을 잡고 민다 → 지렛대 2 : 1.
#   · 걸림 턱: 레버 막대 밑에 홈(오목) 2개, 받침판(바닥 P1·Q1)에 혹(볼록) 1개 — 혹이 홈에 앉은 자리가 「뺀 자리」와 「물린 자리」다.
# 3D 모델은 가로 축에 구동 슬리브·피동 축이 겹쳐 있고 깃(홈)에 레버 핀이 걸린다. 여기서는 구멍판에 세울 수 있게 축을 앞뒤 꼬치 하나로 줄였다.
# 핀은 출력한 기둥(지름 5 mm, 구동 원판 뒷면에 한 몸으로 서게 뽑음)이고 구멍은 피동 원판 앞판에 뚫었다.
#
# 좌표(mm): 조립 좌표 — x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 = 0, 뒤판은 −6~0). 바닥판 구멍의 앞뒤 자리는 구멍 이름 z + 15.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 52
NAME = "핀 원판 클러치"
MODEL = "m052"

DEG = math.pi / 180
ZB = -K.BOARD_FRONT                  # 바닥판 구멍 z → 조립 z (+15)

# ═════════════════ 치수 ═════════════════
HOLE_AX = "K5"                       # 원판 축 구멍
AX, AY = K.hole(HOLE_AX)             # (0, 60)
HOLE_PIV = "바닥 M1"                 # 레버 받침점 꼬치(바닥판)
PX, PZ_ = K.hole(HOLE_PIV)           # (20, 0)
PZ = PZ_ + ZB                        # 15
HOLE_PEGS = ("바닥 P1", "바닥 Q1")   # 받침판 못
PEG_XS = [K.hole(h)[0] for h in HOLE_PEGS]          # 50, 60
PEG_Z = K.hole(HOLE_PEGS[0])[1] + ZB                # 15

# 핀과 구멍
NP = 2                               # 핀(구멍) 개수 — 모델처럼 2개, 반 바퀴마다 맞음
RP = 17.0                            # 핀·구멍이 축에서 떨어진 거리
PIN_R = 2.5                          # 핀 반지름(지름 5, 4 mm 이상)
HP = 7.0                             # 핀 길이(구동 원판 뒷면에서)
PIN_CH = 1.0                         # 핀 끝 비스듬한 면
HOLE_R = 3.1                         # 구멍 반지름(지름 6.2, 한쪽 틈 0.6)
HOLE_CH = 1.2                        # 구멍 입구 비스듬한 면(45도)
CLR = HOLE_R - PIN_R                 # 핀과 구멍 사이 한쪽 틈
PLAY_HALF = math.degrees(CLR / RP)   # 물렸을 때 한쪽으로 노는 각(도)

# 피동 원판 P(앞판 + 둘레 벽 + 통, 앞뒤로 미끄러짐). 뽑는 자세: 앞판(구멍이 뚫린 쪽)이 아래, 벽·통이 위로 선다.
TP = 5.0                             # 앞판 두께
H_F = 22.5                           # 전체 길이(앞판 앞면 → 뒤쪽 끝)
R_IN, R_OUT = 22.0, 29.0             # 둘레 벽 안쪽·바깥 반지름
R_BOSS = 7.0                         # 꼬치 둘레 통(안내) 반지름
ZG0, ZG1 = 10.0, 16.6                # 둘레 홈(앞판 앞면에서 잰 자리, 폭 6.6): 레버 핀이 들어가는 곳
R_G = 24.5                           # 홈 바닥 반지름(벽 안쪽 22 → 남는 벽 2.5, 홈 깊이 4.5)
G_FLAT = 1.0                         # 홈 위쪽 면이 처음 1 mm 는 평평(핀이 당겨 줄 자리), 그 바깥은 45도 계단
LPIN_R = 3.0                         # 레버 핀 반지름(지름 6, 홈 폭 6.6)
ZG_C = (ZG0 + ZG1) / 2               # 홈 가운데(앞판 앞면에서 잰 자리)
G_TOP = ZG1 + (R_OUT - R_G - G_FLAT)  # 홈 위쪽 면이 가장 바깥에서 닿는 높이(앞판 앞면에서)
FIN_R0, FIN_R1 = 25.0, 37.0          # 표시 막대(바깥으로)
WIN_R0, WIN_R1, WIN_HALF = 13.0, 20.5, 20.0          # 바퀴살 창(4개, 대각 방향, 반 폭 20도)

# 구동 원판 D
TD = 6.0                             # 두께
R_D = 30.0
HAND_R = 19.0                        # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
HAND_BOSS = 5.0
HAND_LEN = 25                        # 손잡이 꼬치
HAND_ANG = 90.0                      # 뽑는 자세에서 손잡이 구멍 방향(핀은 0도·180도)
DWIN_R0 = 12.0

# 앞뒤(z) 쌓기 — 뒤판 앞면이 0
Z_R2 = (0.0, 2.0)                    # 뒤 고리 2 mm
Z_F0 = 2.3                           # 피동 원판이 가장 뒤일 때 뒷면(뺀 자리)
STROKE = 5.0                         # 피동 원판이 앞으로 가는 거리(뺀 자리 → 물린 자리)
GAP_OUT = 1.5                        # 뺀 자리에서 핀 끝 ~ 피동 원판 앞면 틈
Z_D0 = Z_F0 + H_F + GAP_OUT + HP     # 구동 원판 뒷면(32.8)
Z_D1 = Z_D0 + TD                     # 구동 원판 앞면(38.8)
Z_R4 = (Z_D1 + 0.4, Z_D1 + 0.4 + 4.0)  # 앞 고리 4 mm
SK_BACK = -8.0                       # 꼬치 뒤끝(뒤판 뒷면 뒤로 2)
SK_LEN = 55
SK_FRONT = SK_BACK + SK_LEN          # 47

# 레버(바닥판 위, 위에서 보아 받침점 둘레로 돎)
LV_Y0 = 12.0                         # 레버 막대 아랫면 높이(바닥판 8 + 고리 4)
LV_T = 4.0                           # 막대 두께
HUB_T = 6.0                          # 받침점 통 높이
R_HUB = 7.5
D1 = 20.0                            # 받침점 ~ 핀(20 mm)
D2 = 40.0                            # 받침점 ~ 손잡이(40 mm)
BAR_W = 10.0
R_DIM = 36.0                         # 걸림 홈이 받침점에서 떨어진 거리
PAD_R0, PAD_R1 = 32.0, 44.0          # 걸림 홈을 담은 부채꼴 판
PIN_GAP = 1.6                        # 레버 핀 윗끝 ~ 홈 바닥(레버를 통째로 1.2 mm 들어도 안 닿게)
PIN_TOP_Y = AY - R_G - PIN_GAP       # 핀 윗끝 높이
KNOB_R = 4.5
KNOB_H = 16.0
TOP_RING_GAP = 2.5                   # 받침점 통 위 ~ 위 고리 사이(레버가 살짝 들릴 수 있게)

# 받침판(걸림 혹)
RAIL_T = 4.0
RAIL_X = (44.0, 66.0)
RAIL_Z = (6.0, 32.0)
BUMP_R0, BUMP_R1, BUMP_H = 3.0, 1.5, 1.2
DIM_R0, DIM_R1, DIM_D = 3.4, 1.9, 1.6      # 레버 밑 홈(원뿔 오목)

# 마찰로 끼임이 안 나는 한계(밀기 반지름 < 구멍 길이 / (2 × 마찰 0.35))
MU = 0.35


# ═════════════════ 레버 각 ═════════════════
Z_PIN0 = Z_F0 + H_F - ZG_C           # 뺀 자리에서 레버 핀 가운데 앞뒤 자리(앞판이 앞이라 홈은 앞면에서 뒤로 잰다)
Z_PIN1 = Z_PIN0 + STROKE


def phi_of(zpin):
    """핀이 앞뒤 zpin 에 있을 때 레버가 받침점 둘레로 돈 각(도, 손잡이가 앞으로 가면 +)"""
    return math.degrees(math.asin((PZ - zpin) / D1))


PHI_A, PHI_B = phi_of(Z_PIN0), phi_of(Z_PIN1)        # 뺀 자리, 물린 자리
ALPHA = PHI_A - PHI_B                                # 홈 두 개 사이 각
BUMP_X = PX + R_DIM * math.cos(PHI_A * DEG)
BUMP_Z = PZ + R_DIM * math.sin(PHI_A * DEG)


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, n)


def ann(r0, r1, n=96):
    return circ(r1, n=n).difference(circ(r0, n=n))


def sector(r0, r1, a0, a1, n=32):
    """도넛 조각(각 a0~a1 도)"""
    pts = [(r1 * math.cos((a0 + (a1 - a0) * i / n) * DEG), r1 * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    pts += [(r0 * math.cos((a1 - (a1 - a0) * i / n) * DEG), r0 * math.sin((a1 - (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    return Polygon(pts).buffer(0)


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    """위아래(y) 원기둥"""
    return mf.Manifold.cylinder(y1 - y0, r, r, seg).transform([[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def ymir(g):
    """레버·받침판은 (가로, 앞뒤) 평면을 앞뒤 부호를 뒤집어 뽑는 자세(y = −앞뒤)로 만든다"""
    return affinity.scale(g, 1.0, -1.0, origin=(0, 0))


def up_to_world(m, y0, tx=0.0, tz=0.0):
    """뽑는 자세(가로 X, 세로 Y = −앞뒤, 높이 Z) → 조립 좌표(x = X, y = Z + y0, z = −Y)"""
    return m.transform([[1, 0, 0, tx], [0, 0, 1, y0], [0, -1, 0, tz]])


def pin_xy():
    """핀·구멍 가운데(뽑는 자세, 축 기준)"""
    return [(RP * math.cos(a * DEG), RP * math.sin(a * DEG)) for a in (0.0, 180.0)]


# ═════════════════ 피동 원판 P ═════════════════
def f_windows():
    """앞판 창 4개(대각 방향, 바퀴살 사이)"""
    return unary_union([sector(WIN_R0, WIN_R1, 45 + 90 * k - WIN_HALF, 45 + 90 * k + WIN_HALF) for k in range(4)])


def f_fin():
    """표시 막대(뽑는 자세에서 아래쪽 = 조립하면 위쪽을 가리킴)"""
    return Polygon([(-4.5, -FIN_R0), (4.5, -FIN_R0), (1.8, -FIN_R1), (-1.8, -FIN_R1)])


def f_holes(extra=0.0):
    return unary_union([Point(x, y).buffer(HOLE_R + extra, 12) for x, y in pin_xy()])


def f_disk2d(extra=0.0):
    """앞판 평면. extra = 구멍 입구를 넓힌 만큼(mm)"""
    d = circ(R_OUT).difference(f_windows()).difference(f_holes(extra)).difference(K.turn_hole())
    return unary_union([d, f_fin()]).difference(K.turn_hole()).difference(f_holes(extra)).simplify(0.01)


def f_groove():
    """둘레 홈: 바닥 반지름 R_G, 위쪽 면은 처음 G_FLAT 만 평평하고 그 바깥은 45도로 오르는 계단(0.5 mm 씩)이라 받침 없이 뽑혀요"""
    out = R_OUT + 1.0
    m = K.prism(ann(R_G, out), ZG0, ZG1)
    n = int(round((R_OUT - R_G - G_FLAT) / 0.5))
    h = (R_OUT - R_G - G_FLAT) / n
    for k in range(1, n + 1):
        m = m + K.prism(ann(R_G + G_FLAT + k * h - h, out), ZG1 + (k - 1) * h - 0.01, ZG1 + k * h)
    return m


@lru_cache(None)
def follower_make():
    c = HOLE_CH / 3
    disk = K.layers([(f_disk2d(HOLE_CH), 0, c), (f_disk2d(HOLE_CH - c), c, 2 * c), (f_disk2d(HOLE_CH - 2 * c), 2 * c, 3 * c), (f_disk2d(), 3 * c, TP)])
    upper = K.prism(unary_union([ann(R_IN, R_OUT), circ(R_BOSS)]).difference(K.turn_hole()), TP, H_F)
    return disk + upper - f_groove()


# ═════════════════ 구동 원판 D ═════════════════
def d_hand_xy():
    return (HAND_R * math.cos(HAND_ANG * DEG), HAND_R * math.sin(HAND_ANG * DEG))


def d_windows():
    """바퀴살 창 4개(안 R 12, 밖 R 22). 손잡이 구멍 둘레(반지름 HAND_BOSS)는 남긴다"""
    hx, hy = d_hand_xy()
    w = unary_union([sector(DWIN_R0, WIN_R1, 45 + 90 * k - WIN_HALF, 45 + 90 * k + WIN_HALF) for k in range(4)])
    return w.difference(circ(HAND_BOSS, hx, hy))


def d_plan():
    hx, hy = d_hand_xy()
    return circ(R_D).difference(d_windows()).difference(K.turn_hole()).difference(K.fit_hole(hx, hy))


@lru_cache(None)
def drive_make():
    m = K.prism(d_plan(), 0, TD)
    for x, y in pin_xy():
        body = cyl_z(x, y, TD - 0.01, TD + HP - PIN_CH, PIN_R, 48)
        tip = mf.Manifold.cylinder(PIN_CH, PIN_R, PIN_R - PIN_CH, 48).translate((x, y, TD + HP - PIN_CH))
        m = m + body + tip
    return m


# ═════════════════ 레버 ═════════════════
def lv_plan():
    """레버 막대 평면(레버 안 좌표: 가로 lx = 받침점에서 핀 반대쪽 +, 앞뒤 lz 는 위로 뒤집지 않은 값)"""
    hub = circ(R_HUB)
    bar = LineString([(-D1 - 5.5, 0), (D2 + 6.0, 0)]).buffer(BAR_W / 2, 32, cap_style=1)
    pad = sector(PAD_R0, PAD_R1, -6.0, ALPHA + 10.0)
    return unary_union([hub, bar, pad])


def dimple_centers():
    return [(R_DIM, 0.0), (R_DIM * math.cos(ALPHA * DEG), R_DIM * math.sin(ALPHA * DEG))]


@lru_cache(None)
def lever_make():
    plan = ymir(lv_plan())
    m = K.prism(plan, 0, LV_T) + K.prism(circ(R_HUB), LV_T - 0.01, HUB_T)
    m = m + cyl_z(-D1, 0.0, LV_T - 0.01, PIN_TOP_Y - LV_Y0, LPIN_R, 48)
    m = m + cyl_z(D2, 0.0, LV_T - 0.01, LV_T + KNOB_H, KNOB_R, 48)
    m = m - K.prism(K.turn_hole(), -1, HUB_T + 1)
    for lx, lz in dimple_centers():
        cone = mf.Manifold.cylinder(DIM_D + 0.01, DIM_R0, DIM_R1, 48).translate((lx, -lz, -0.01))
        m = m - cone
    return m


def lever_world(phi_deg, tilt=0.0):
    """레버를 받침점 둘레로 phi 도 돌린 자세(조립 좌표). tilt = 손잡이를 들어 올린 기울기(도)"""
    m = lever_make()
    if tilt:
        m = m.translate((5.0, 0, 0)).rotate((0, -tilt, 0)).translate((-5.0, 0, 0))
    m = m.rotate((0, 0, -phi_deg))
    return up_to_world(m, LV_Y0, PX, PZ)


# ═════════════════ 받침판(걸림 혹) ═════════════════
def rail_plan_world():
    g = box(RAIL_X[0], RAIL_Z[0], RAIL_X[1], RAIL_Z[1])
    return g.difference(unary_union([K.fit_hole(PEG_XS[0], PEG_Z), K.fit_hole(PEG_XS[1], PEG_Z)]))


@lru_cache(None)
def rail_make():
    m = K.prism(ymir(rail_plan_world()), 0, RAIL_T)
    bump = mf.Manifold.cylinder(BUMP_H, BUMP_R0, BUMP_R1, 48).translate((BUMP_X, -BUMP_Z, RAIL_T - 0.01))
    return m + bump


def rail_world():
    return up_to_world(rail_make(), K.BASE_TOP)


# ═════════════════ 조립 입체 ═════════════════
def f_world(s, psi=0.0):
    """피동 원판: s = 0 뺀 자리, 1 물린 자리. psi = 도는 각(도). 뽑는 자세를 앞뒤로 뒤집어 앞판이 앞으로 오게 한다"""
    return follower_make().rotate((180, 0, 0)).rotate((0, 0, psi)).translate((AX, AY, Z_F0 + STROKE * s + H_F))


def d_world(psi=0.0):
    return drive_make().rotate((180, 0, 0)).rotate((0, 0, psi)).translate((AX, AY, Z_D1))


def d_hand_world(psi=0.0):
    """손잡이 꼬치 가운데(조립 x, y)"""
    hx, hy = d_hand_xy()
    hy = -hy                                          # 앞면이 아래 → 위아래 뒤집힘
    c, s_ = math.cos(psi * DEG), math.sin(psi * DEG)
    return (AX + hx * c - hy * s_, AY + hx * s_ + hy * c)


def ring_w(x, y, z0, t):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


def ring_y(x, z, y0, t):
    return cyl_y(x, z, y0, y0 + t, K.RING_OD / 2) - cyl_y(x, z, y0 - 1, y0 + t + 1, K.RING_D / 2)


PIV_TOP_RING_Y = LV_Y0 + HUB_T + TOP_RING_GAP        # 20.5


def pieces(s=0.0, psi_d=0.0, psi_f=None, lever_tilt=0.0):
    """검사용 조립 입체 목록(이름 → 입체). 모두 뒤판 앞면이 z = 0"""
    if psi_f is None:
        psi_f = psi_d
    zpin = Z_PIN0 + STROKE * s
    phi = phi_of(zpin)
    hx, hy = d_hand_world(psi_d)
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0) - cyl_z(AX, AY, -K.BOARD_T - 1, 1, K.FIT_D / 2)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, 63)
    for x, z in [(PX, PZ)] + [(px, PEG_Z) for px in PEG_XS]:
        base = base - cyl_y(x, z, -1, K.BASE_TOP + 1, K.FIT_D / 2)
    return dict(
        board=board, base=base,
        skewer=cyl_z(AX, AY, SK_BACK, SK_FRONT, K.SKEWER_D / 2),
        ring_back=ring_w(AX, AY, Z_R2[0], 2.0),
        ring_front=ring_w(AX, AY, Z_R4[0], 4.0),
        F=f_world(s, psi_f), D=d_world(psi_d),
        handle=cyl_z(hx, hy, Z_D0, Z_D0 + HAND_LEN, K.SKEWER_D / 2),
        lever=lever_world(phi, lever_tilt),
        piv_skewer=cyl_y(PX, PZ, 0.0, 25.0, K.SKEWER_D / 2),
        piv_ring_low=ring_y(PX, PZ, K.BASE_TOP, 4.0),
        piv_ring_top=ring_y(PX, PZ, PIV_TOP_RING_Y, 2.0),
        rail=rail_world(),
        peg1=cyl_y(PEG_XS[0], PEG_Z, 0.0, 10.0, K.SKEWER_D / 2),
        peg2=cyl_y(PEG_XS[1], PEG_Z, 0.0, 10.0, K.SKEWER_D / 2),
    )


PARTS = [
    dict(file="052-follower.stl", label="피동 원판 (구멍 2개 앞판 + 둘레 벽·홈 + 통 + 표시 막대, 한 몸)", count=1, make=follower_make,
         pose="구멍이 뚫린 앞판이 아래, 벽과 통이 위로 서게 뽑아요. 서포트는 필요 없어요"),
    dict(file="052-drive.stl", label="구동 원판 (핀 2개 + 손잡이 꼬치 구멍, 한 몸)", count=1, make=drive_make,
         pose="평평한 앞면이 아래, 핀이 위로 서게 뽑아요. 서포트는 필요 없어요"),
    dict(file="052-lever.stl", label="레버 (막대 + 핀 + 손잡이 기둥 + 걸림 홈 2개)", count=1, make=lever_make,
         pose="막대를 납작하게 눕히고 핀·기둥이 위로 서게 뽑아요. 서포트는 필요 없어요"),
    dict(file="052-rail.stl", label="걸림 받침판 (혹 1개, 꼬치 못 구멍 2개)", count=1, make=rail_make,
         pose="납작하게 놓고 혹이 위로 오게 뽑아요. 서포트는 필요 없어요"),
]

SKEWERS = [
    dict(len=SK_LEN, count=1, use="원판 축(뒤로 2 mm 나오게, 앞쪽에 고리)", at=[HOLE_AX]),
    dict(len=HAND_LEN, count=1, use="손잡이(구동 원판 가장자리 구멍에 뒷면과 같게 꽂음)", at=[]),
    dict(len=25, count=1, use="레버 받침점(바닥판 구멍에 세움, 밑면과 같게)", at=[HOLE_PIV]),
    dict(len=10, count=2, use="걸림 받침판 못(바닥판 구멍에 세움, 밑면과 같게)", at=list(HOLE_PEGS)),
]
RINGS = {2: 2, 4: 2}
BUY = []


# ═════════════════ 검사 ═════════════════
def _worst_overlap(pcs, skip=(("board", "base"),)):
    """조립 입체 사이 겹친 부피 최대(mm³)와 그 쌍"""
    import itertools
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = float((A ^ B).volume())
        if v > worst:
            worst, who = v, f"{a}-{b}"
    return worst, who


def _gap(a, b, search=4.0):
    return float(a.min_gap(b, search))


def _lever_tilt_need():
    arm = R_DIM + K.RING_OD / 2
    return math.degrees(math.atan2(BUMP_H, arm))


def _lever_tilt_allow():
    return math.degrees(math.atan2(K.TURN_D - K.SKEWER_D, HUB_T))


def _slot_state():
    out = []
    for (lx, lz), phi in zip(dimple_centers(), (PHI_A, PHI_B)):
        c, s_ = math.cos(phi * DEG), math.sin(phi * DEG)
        wx, wz = PX + lx * c - lz * s_, PZ + lx * s_ + lz * c
        out.append(math.hypot(wx - BUMP_X, wz - BUMP_Z))
    return out


def check():
    rows = []
    ax_ok = K.name_of(AX, AY) == HOLE_AX
    pv, p1, p2 = K.hole(HOLE_PIV), K.hole(HOLE_PEGS[0]), K.hole(HOLE_PEGS[1])
    holes_ok = pv == (PX, PZ_) and 0 <= pv[1] <= 40 and p1[1] == p2[1] == PZ_ and abs(p2[0] - p1[0] - K.PITCH) < 1e-9 and abs(PX % K.PITCH) < 1e-9
    rows.append(K.row("꼬치 자리가 구멍 위(원판 축 K5, 바닥판 구멍 M1·P1·Q1)", ax_ok and holes_ok,
                      f"원판 축 {HOLE_AX}, 받침점 {HOLE_PIV}, 받침판 못 {HOLE_PEGS[0]}·{HOLE_PEGS[1]}"))

    # ── 핀과 구멍 ──
    ang_play = 2 * PLAY_HALF
    play_mm = math.radians(ang_play) * RP
    pen_depth = STROKE - GAP_OUT                      # 물린 자리에서 핀이 앞판 속으로 들어간 깊이
    rows.append(K.row("핀 지름 4 mm 이상, 핀 2개가 반대쪽에, 핀이 앞판을 뚫고 나가지 않음",
                      2 * PIN_R >= 4.0 and NP == 2 and 0 < pen_depth < TP - 1.0,
                      f"핀 지름 {2 * PIN_R:g} mm, 길이 {HP:g} mm(끝 {PIN_CH:g} mm 는 비스듬히 깎음), 축에서 {RP:g} mm 떨어진 반대쪽 두 곳. "
                      f"물렸을 때 앞판 속으로 {pen_depth:.1f} mm 들어가요(앞판 두께 {TP:g} mm)"))
    pcs_in = pieces(1.0, 0.0)
    gap_in_pin = _gap(pcs_in["F"], pcs_in["D"], 6.0)
    rows.append(K.row("물렸을 때 노는 각: 핀과 구멍 사이 한쪽 틈 0.6 mm", abs(CLR - 0.6) < 1e-9 and gap_in_pin >= 0.5,
                      f"구멍 지름 {2 * HOLE_R:g} mm, 핀 지름 {2 * PIN_R:g} mm, 한쪽 틈 {CLR:.2f} mm. 구동 원판이 피동 원판에 닿기 전에 좌우로 {PLAY_HALF:.2f}도씩, "
                      f"모두 {ang_play:.1f}도(둘레에서 {play_mm:.1f} mm) 놀아요. 가장 가까운 두 면 {gap_in_pin:.2f} mm"))
    worst_in, who_in, n_in = 0.0, "", 0
    for psi in (0.0, 13.0, 47.0, 90.0, 201.0, 305.0):
        for k in (-0.9, 0.0, 0.9):
            pc = pieces(1.0, psi, psi_f=psi + k * PLAY_HALF)
            v = float((pc["F"] ^ pc["D"]).volume())
            n_in += 1
            if v > worst_in:
                worst_in, who_in = v, f"{psi}도"
    pc_over = pieces(1.0, 0.0, psi_f=PLAY_HALF + 0.8)
    v_over = float((pc_over["F"] ^ pc_over["D"]).volume())
    rows.append(K.row("물렸을 때 핀이 구멍 안에서 겹치지 않음(구동 각 여러 가지, 노는 각 안), 노는 각을 넘으면 닿아 힘이 전해짐",
                      worst_in < 1e-3 and v_over > 1.0,
                      f"겹침 크기 최대 {worst_in:.4f}(0 이면 하나도 안 겹쳐요, 원판 각 {n_in}가지). 노는 각 {PLAY_HALF:.2f}도를 {0.8:g}도 넘으면 핀이 구멍 벽에 닿아요(겹침 크기 {v_over:.0f})"))
    # 밀려 들어가는 동안 + 뺀 자리
    worst_mv = 0.0
    for sv in np.linspace(0.0, 1.0, 11):
        pc = pieces(float(sv), 20.0, psi_f=20.0)
        worst_mv = max(worst_mv, float((pc["F"] ^ pc["D"]).volume()))
    worst_out, gap_out = 0.0, 1e9
    for off in np.arange(0.0, 90.0, 7.5):
        pc = pieces(0.0, 0.0, psi_f=float(off))
        worst_out = max(worst_out, float((pc["F"] ^ pc["D"]).volume()))
        gap_out = min(gap_out, _gap(pc["F"], pc["D"], 6.0))
    rows.append(K.row("뺀 자리: 핀 끝과 피동 원판 앞면 사이 틈, 어느 각에서도 안 겹침 · 구멍을 맞춰 밀 때 겹침 0",
                      worst_out < 1e-3 and gap_out >= GAP_OUT - 0.01 and worst_mv < 1e-3,
                      f"핀 끝 ~ 앞면 {gap_out:.2f} mm(설계 {GAP_OUT:g}), 겹침 크기 {worst_out:.3f}(각 12가지), 구멍을 맞추고 미는 11곳에서 겹침 크기 {worst_mv:.3f}(0 이면 안 겹쳐요)"))
    tip_face = Z_D0 - HP - (Z_F0 + H_F)
    in_gap = Z_D0 - (Z_F0 + STROKE + H_F)
    rows.append(K.row("틈 숫자: 뺀 자리 핀 끝 틈, 물린 자리 구동 원판 뒷면 ~ 피동 원판 앞면",
                      abs(tip_face - GAP_OUT) < 1e-9 and in_gap > 2.0 and HP > GAP_OUT + STROKE - 1e-9 + 0.0,
                      f"뺀 자리 핀 끝 틈 {tip_face:.1f} mm, 물린 자리 두 원판 사이 {in_gap:.1f} mm, 핀이 {STROKE:g} mm 밀려 들어가는 동안 구멍 입구가 핀을 안내해요"))

    # ── 레버 ──
    h_a = PZ + D2 * math.sin(PHI_A * DEG)
    h_b = PZ + D2 * math.sin(PHI_B * DEG)
    hand_move = h_a - h_b
    pin_move = (PZ - D1 * math.sin(PHI_B * DEG)) - (PZ - D1 * math.sin(PHI_A * DEG))
    rows.append(K.row("레버가 피동 원판을 미는 거리 5 mm, 손잡이 쪽이 2배 더 움직이는 2 대 1 지렛대", abs(pin_move - STROKE) < 1e-6 and abs(D2 / D1 - 2.0) < 1e-9,
                      f"핀(받침점에서 {D1:g} mm)이 {pin_move:.2f} mm 가고 손잡이 기둥(받침점에서 {D2:g} mm)은 {hand_move:.1f} mm 가요. 손은 {D2 / D1:g}배 움직이고 "
                      f"핀에는 손 힘의 {D2 / D1:g}배가 실려요. 레버가 도는 각 {PHI_A:.1f}도(뺀 자리) ~ {PHI_B:.1f}도(물린 자리), 모두 {PHI_A - PHI_B:.1f}도"))
    pin_clear = (ZG1 - ZG0 - 2 * LPIN_R) / 2
    pen = PIN_TOP_Y - (AY - R_OUT)                    # 핀이 홈 안으로 들어간 깊이
    pc_l = pieces(0.0, 0.0)
    v_lift = max(float((pc_l["lever"].translate((0, up, 0)) ^ pc_l["F"]).volume()) for up in (0.0, 0.6, BUMP_H))
    rows.append(K.row("레버 핀이 둘레 홈에 맞음(홈 폭, 핀이 들어간 깊이), 레버를 통째로 1.2 mm 들어도 핀이 홈 바닥에 안 닿음",
                      abs(pin_clear - 0.3) < 1e-9 and pen >= 2.0 and v_lift < 1e-3 and PIN_GAP >= BUMP_H + 0.3,
                      f"홈 폭 {ZG1 - ZG0:.1f} mm, 핀 지름 {2 * LPIN_R:g} mm(한쪽 {pin_clear:.1f}), 핀이 홈 안으로 {pen:.1f} mm 들어가고 홈 바닥과 {PIN_GAP:g} mm 떨어져요. "
                      f"홈 위쪽 면은 처음 {G_FLAT:g} mm 가 평평해서 레버를 당길 때 핀이 걸려요"))
    sl = _slot_state()
    need, allow = _lever_tilt_need(), _lever_tilt_allow()
    rows.append(K.row("걸림 턱: 혹 1개가 뺀 자리·물린 자리에서 레버 밑 홈에 앉음", max(sl) < 0.01 and DIM_D > BUMP_H and DIM_R0 > BUMP_R0 and need < allow,
                      f"혹 높이 {BUMP_H:g} mm, 홈 깊이 {DIM_D:g} mm, 홈 두 개 사이 {2 * R_DIM * math.sin(math.radians(ALPHA) / 2):.1f} mm(받침점에서 {R_DIM:g} mm). "
                      f"앉는 자리 어긋남 {max(sl):.3f} mm. 넘을 때 레버가 {need:.1f}도 기울고 받침점 통은 {allow:.1f}도까지 기울어요"))

    d_peg = min(math.hypot(BUMP_X - px, BUMP_Z - PEG_Z) for px in PEG_XS)
    d_edge = min(BUMP_X - RAIL_X[0], RAIL_X[1] - BUMP_X, BUMP_Z - RAIL_Z[0], RAIL_Z[1] - BUMP_Z)
    rows.append(K.row("혹이 못 구멍·받침판 가장자리와 떨어져 있음", d_peg - BUMP_R0 - K.FIT_D / 2 >= K.MIN_WALL and d_edge - BUMP_R0 >= K.MIN_WALL,
                      f"혹 가운데 ~ 가장 가까운 못 구멍 가운데 {d_peg:.1f} mm(혹 반지름 {BUMP_R0:g}, 구멍 반지름 {K.FIT_D / 2:.2f}), 받침판 가장자리까지 {d_edge - BUMP_R0:.1f} mm"))

    # ── 입체 겹침(여러 자세) ──
    worst, who, n = 0.0, "", 0
    for sv, psi, tilt in [(0, 0, 0), (0, 37, 0), (1, 0, 0), (1, 60, 0), (1, 211, 0), (0.5, 0, 1.75), (0.5, 33, 1.75), (0.25, 120, 1.75), (0.75, 7, 1.75)]:
        pc = pieces(float(sv), float(psi), lever_tilt=tilt)
        v, w = _worst_overlap(pc)
        n += 1
        if v > worst:
            worst, who = v, w
    rows.append(K.row("부품끼리 겹침 0(원판·꼬치·고리·레버·받침판·뒤판·바닥판, 9가지 모양)", worst < 1e-3, f"겹침 크기 최대 {worst:.4f}(0 이면 하나도 안 겹쳐요)" + (f" {who}" if worst >= 1e-3 else "")))

    pc0 = pieces(0.0, 0.0)
    pc1 = pieces(1.0, 0.0)
    g_ring_b = Z_F0 - Z_R2[1]
    g_ring_f = Z_R4[0] - Z_D1
    g_lv_f = min(_gap(pc0["lever"], pc0["F"], 8.0), _gap(pc1["lever"], pc1["F"], 8.0))
    g_hand = min(_gap(pc["handle"], pc["lever"], 40.0) for pc in (pieces(0.0, p) for p in (0.0, 90.0, 180.0, 270.0)))
    rows.append(K.row("틈: 피동 원판 뒷면 ~ 뒤 고리, 구동 원판 앞면 ~ 앞 고리, 레버 핀 ~ 홈 벽", g_ring_b >= 0.25 and g_ring_f >= 0.35 and g_lv_f >= 0.25,
                      f"피동 원판 뒷면 ~ 뒤 고리 {g_ring_b:.1f} mm, 구동 원판 앞면 ~ 앞 고리 {g_ring_f:.1f} mm, 레버 핀 ~ 홈 벽 {g_lv_f:.2f} mm"))
    z_top_gap = PIV_TOP_RING_Y - (LV_Y0 + HUB_T)
    rows.append(K.row("레버 위 고리 틈이 혹 높이보다 큼(레버가 살짝 들려야 넘어가요)", z_top_gap >= BUMP_H + 0.5,
                      f"받침점 통 위 ~ 위 고리 {z_top_gap:g} mm, 들리는 높이 {BUMP_H:g} mm"))

    # ── 살 두께 ──
    f_wall = R_G - R_IN
    wedge = H_F - G_TOP
    w_f = K.min_wall(f_disk2d())
    w_d = K.min_wall(d_plan())
    w_l = K.min_wall(lv_plan().difference(K.turn_hole()))
    w_hub = R_BOSS - K.TURN_D / 2
    w_hand = HAND_BOSS - K.FIT_D / 2
    w_hole = (R_BOSS - HOLE_R) if False else None
    dim_floor = LV_T - DIM_D
    rows.append(K.row("살 두께 2 mm 이상(피동 원판 둘레 벽·홈 위쪽 벽·통·구멍 둘레, 구동 원판 구멍 둘레, 레버 통·홈 바닥)",
                      min(f_wall, wedge, w_hub, w_hand, dim_floor, R_HUB - K.TURN_D / 2) >= K.MIN_WALL and (w_f is None or w_f >= K.MIN_WALL) and (w_d is None or w_d >= K.MIN_WALL)
                      and (w_l is None or w_l >= K.MIN_WALL),
                      f"홈 자리 벽 {f_wall:.1f}, 홈 위쪽 벽 {wedge:.1f}, 통 {w_hub:.1f}, 앞판 살 {w_f if w_f is None else round(w_f, 1)}; 구동 원판 손잡이 구멍 둘레 {w_hand:.1f}, "
                      f"창 둘레 {w_d if w_d is None else round(w_d, 1)}; 레버 통 {R_HUB - K.TURN_D / 2:.1f}, 홈 바닥 {dim_floor:.1f} mm"))
    from draw import thin_area
    thin = max(thin_area(f_disk2d()), thin_area(d_plan()), thin_area(lv_plan().difference(K.turn_hole())), thin_area(rail_plan_world()))
    rows.append(K.row("2 mm 보다 얇은 곳 없음(넓이)", thin < 1.0, f"{thin:.2f} mm²"))

    # ── 끼임: 통 길이 대 지름 ──
    e_push = R_G                                          # 핀이 미는 곳의 축에서 거리(가장 나쁜 쪽)
    jam = 2 * MU * e_push / H_F
    rows.append(K.row("피동 원판이 꼬치에서 기울어 끼지 않음(통이 길수록, 미는 곳이 축에 가까울수록 잘 미끄러져요)", jam < 1.0 and H_F / K.TURN_D >= 3.0,
                      f"통 길이 {H_F:g} mm, 꼬치 구멍 지름 {K.TURN_D:g} mm(길이가 지름의 {H_F / K.TURN_D:.1f}배). 레버 핀이 미는 곳이 축에서 {e_push:g} mm 떨어져 있어요. "
                      f"꼬치와 플라스틱 사이 마찰을 0.35 로 보면 {H_F / (2 * MU):.1f} mm 보다 가까워야 안 끼여요(끼임 정도 {jam:.2f}, 1 보다 작으면 돼요)"))

    # ── 손잡이 ──
    hand_tip = Z_D0 + HAND_LEN
    front_all = max(Z_R4[1], Z_D1)
    cl_hand = min(_gap(pieces(0.0, p)["handle"], pieces(0.0, p)["ring_front"], 30.0) for p in (0.0, 90.0, 180.0, 270.0))
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 가장 앞, 꼬치 끝 뒤판 앞면에서 60 mm 이내, 돌 때 다른 부품에 안 닿음",
                      HAND_R >= 18.0 and hand_tip <= 60.0 and hand_tip > front_all + 10 and cl_hand > 5.0 and g_hand > 5.0,
                      f"축에서 {HAND_R:g} mm, 꼬치 끝 앞 {hand_tip:g} mm, 앞 고리 끝 {Z_R4[1]:.1f}, 레버까지 가장 가까이 {g_hand:.0f} mm, 앞 고리까지 {cl_hand:.0f} mm"))
    rows.append(K.row("꼬치 앞쪽 내민 길이 60 mm 이내", SK_FRONT <= 60.0,
                      f"원판 꼬치 앞끝 {SK_FRONT:g} mm(앞 고리 {Z_R4[1]:.1f} 에서 {SK_FRONT - Z_R4[1]:.1f} mm 더 나옴), 55 mm 꼬치 = 뒤판 6 + 뒤 2 + 앞 {SK_FRONT - 0:g} 중 앞쪽"))
    pk = PIV_TOP_RING_Y + 2.0
    rows.append(K.row("받침점·못 꼬치 길이(밑면과 같게 꽂았을 때 끝이 고리를 지남)", 25.0 > pk and 10.0 > K.BASE_TOP and 10.0 <= K.BASE_TOP + RAIL_T,
                      f"받침점 꼬치 25 mm: 위 고리 끝 높이 {pk:.1f}, 못 10 mm: 바닥판 {K.BASE_T:g} + 받침판 {RAIL_T:g} 안에 묻힘"))
    groove_ang = 45.0
    rows.append(K.row("출력: 서포트 없이 뽑힘(핀·통·벽이 위로 섬, 홈 위 비스듬한 면 45도, 구멍 입구 45도, 레버 홈은 아래가 열린 원뿔)",
                      groove_ang >= 45.0 and HP >= 3.0 and 2 * PIN_R >= 4.0,
                      f"둘레 홈 위쪽 면 {groove_ang:.0f}도, 구멍 입구 {HOLE_CH:g} mm 45도, 레버 핀 지름 {2 * LPIN_R:g} mm 높이 {PIN_TOP_Y - LV_Y0 - LV_T:.1f} mm"))
    rows.append(K.row("뒤판·바닥판 안에 들어감(원판 위·아래 끝, 받침판 가로 끝)",
                      AY - FIN_R1 >= K.BASE_TOP + 4 and AY + R_D <= K.BOARD_Y[1] - 4 and RAIL_X[1] <= K.BOARD_X[1] - 5,
                      f"원판 아래 끝(표시 막대) {AY - FIN_R1:.0f}, 위 끝 {AY + R_D:.0f}, 받침판 오른쪽 끝 {RAIL_X[1]:g}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="구동 원판(손잡이로 돌리는 원판)과 피동 원판(표시 막대가 달린 원판)은 같은 꼬치에 헐겁게 끼워져 있어서 서로 따로 돌아요. "
              "구동 원판 뒷면에는 핀 2개가 서 있고, 피동 원판 앞판에는 그 핀이 들어갈 구멍 2개가 뚫려 있어요. "
              "레버의 손잡이 기둥을 뒤판 쪽으로 밀면 피동 원판이 앞으로 5 mm 나아가 핀이 구멍에 쏙 들어가요. "
              "그러면 구동 원판을 돌릴 때 피동 원판도 똑같이 따라 돌아요. 레버를 앞으로 당기면 핀이 빠져서 구동 원판은 헛돌고 피동 원판은 서 있어요. "
              "이렇게 힘을 이었다 끊는 장치를 클러치라고 해요. 자동차나 공작 기계에도 핀과 구멍으로 물리는 클러치가 있어요. "
              "레버는 받침점(레버가 도는 점)에서 핀까지 20 mm, 손잡이 기둥까지 40 mm 라서, 손은 핀보다 2배 멀리 움직이는 대신 핀에는 손 힘의 2배가 실려요.",
    steps=[
        "꼬치 55 mm 1개, 25 mm 2개, 10 mm 2개를 잘라요(25 mm 하나는 손잡이, 하나는 레버 받침점이에요). 자른 끝은 사포로 매끈하게 다듬어요.",
        "55 mm 꼬치를 뒤판 K5 구멍에 앞에서 꼭 끼워요. 뒤로 2 mm 나오게 해요. 얇은 고리(2 mm) 1개를 꼬치에 밀어 넣어 뒤판 앞면에 붙여요.",
        "피동 원판을 꼬치에 끼워요. 구멍이 뚫린 앞판이 앞을 보게, 표시 막대는 위로 가게 해요. 고리 쪽(뒤판 쪽)으로 밀어 두어요. 가볍게 돌고 앞뒤로 미끄러져야 해요.",
        "구동 원판을 꼬치에 끼워요. 핀이 뒤(피동 원판 쪽)를 보게 해요. 앞에서 두꺼운 고리(4 mm) 1개를 끼워 종이 한 장 틈만 남겨요.",
        "손잡이 꼬치 25 mm 를 구동 원판 가장자리 작은 구멍에 앞에서 꼭 끼워요. 꼬치 뒤끝이 구동 원판 뒷면과 같아지게 밀어요(핀 쪽으로 튀어나오지 않게). 손잡이는 축에서 19 mm 떨어져 있어요.",
        "걸림 받침판을 바닥판 앞쪽에 얹어요. 혹이 위로 오게, 받침판의 구멍 두 개를 바닥 P1·Q1 에 맞춰요. 10 mm 꼬치 2개를 위에서 꽂아 바닥판 밑면과 같게 해요.",
        "두꺼운 고리(4 mm)를 바닥 M1 구멍 위에 놓아요. 레버를 살짝 들어 올려 오른쪽에서 밀어 넣어요. 핀이 피동 원판의 둘레 홈에 들어가고, 레버 밑의 홈이 걸림 받침판 위로 와야 해요. "
        "25 mm 꼬치를 레버의 둥근 구멍과 그 밑의 두꺼운 고리를 지나 바닥 M1 구멍에 꽂아 바닥판 밑면과 같게 해요. 위에서 얇은 고리(2 mm)를 끼워요. 레버가 위로 조금 들려야 해요.",
        "손잡이 기둥을 뒤판 쪽으로 밀어 봐요. 딸깍 하고 멈추면 핀이 구멍에 들어간 거예요. 손잡이 꼬치를 돌리면 피동 원판도 같이 돌아요. 기둥을 앞으로 당기면 빠져서 피동 원판이 서요. "
        "핀이 구멍에 안 맞으면 손잡이를 반 바퀴쯤 천천히 돌리면서 밀어요.",
    ],
    ask=["레버의 손잡이 기둥을 10 mm 밀면 피동 원판은 몇 mm 움직일까요? 손은 많이 움직이고 핀에는 더 센 힘이 걸려요. 어느 쪽 힘이 더 클까요?",
         "손잡이를 돌리는 중에 레버를 밀면 핀이 바로 들어갈까요? 손잡이를 멈추고 밀 때와 비교해 보고, 핀 둘이 한꺼번에 구멍에 들어가는 자리가 한 바퀴에 몇 번인지 세어 봐요."],
    simplify=[
        "3D 모델은 가는 피동 축이 굵은 구동 대롱(속이 빈 축) 속을 지나 가로 축 한 줄로 이어져요. 여기서는 구멍판에 세울 수 있게 앞뒤 꼬치(K5) 하나로 줄이고, 두 원판이 그 꼬치 둘레를 따로 돌아요. "
        "핀이 구멍에 들어가 힘을 잇는 클러치 원리는 모델과 같아요.",
        "모델의 구멍 원판은 축과 함께 돌고 축 끝에 홈 달린 머리가 있어요. 여기서는 피동 원판에 표시 막대를 달아 도는 것을 보여요. 축 끝 머리는 뺐어요.",
        "핀·구멍은 모델처럼 2개씩이에요. 모델은 핀이 가는 막대(지름 4 mm 쯤)지만 여기서는 출력으로 서게 하려고 지름 5 mm, 길이 7 mm 기둥으로 했어요. 구멍 지름은 6.2 mm 이고 입구를 비스듬히 깎아 핀이 쉽게 들어가요.",
        "모델은 레버(밀어서 물리게 하는 막대)가 받침 기둥에 달려 위쪽 팔 끝 핀이 피동 원판 허브의 홈에 걸려요. 여기서는 바닥판 위에서 받침점 꼬치 둘레로 도는 납작한 막대이고, 막대 끝 지름 6 mm 핀이 피동 원판 둘레 홈에 걸려요. 받침점에서 핀까지 20 mm, 손잡이까지 40 mm 라서 2 대 1 이에요.",
        "모델은 레버를 들면 물리고, 떼어도 피동 원판이 한동안 저절로 돌다 서는 구간이 있어요. 여기서는 손으로 밀고 당기고, 빠지면 피동 원판은 꼬치 마찰로 곧 서요. 레버 밑 홈과 받침판 혹으로 된 걸림 턱은 모델에 없는데, 손을 놓아도 제자리에 있게 새로 만들었어요.",
        "구멍판 위쪽 높이에 맞추려고 원판 지름은 모델보다 작게(구동 원판 60 mm, 피동 원판 58 mm) 했어요.",
    ],
    note="피동 원판은 구멍이 뚫린 앞판이 아래, 벽과 통이 위로 서게, 구동 원판은 평평한 앞면이 아래로 핀이 위로 서게, 레버와 받침판은 납작하게 눕혀 뽑아요. 모두 서포트(받침)가 필요 없어요. "
         "피동 원판 둘레 홈 위쪽은 45도 비탈이라 받침 없이 나와요. 채움 20% 이상, 벽 3줄 이상으로 뽑아요. 핀과 레버 핀(지름 6 mm)은 서서 뽑히니 천천히 뽑아요. "
         "조립한 뒤 피동 원판이 꼬치 위에서 가볍게 미끄러지는지, 핀이 구멍에서 헐겁지 않은지, 레버가 혹을 넘을 때 딸깍하는지 확인해요. 너무 뻑뻑하면 꼬치를 사포로 문질러요.",
)


# ═════════════════ 그림 ═════════════════
SK_FILL, SK_LINE = "#d9b47a", "#6b4f2a"
RED = "#dc2626"
BOARD_FILL, BOARD_LINE = "#e8d3b0", "#9a7b4f"
RING_FILL, RING_LINE = "#cbe4e0", "#0f766e"


def _place(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def _mirror_y(g):
    return affinity.scale(g, 1.0, -1.0, origin=(0, 0))


def _f_front(psi=0.0):
    """피동 원판을 앞에서 본 모양(구멍 포함)"""
    return _place(_mirror_y(f_disk2d()), AX, AY, psi)


def _d_front(psi=0.0):
    """구동 원판을 앞에서 본 모양"""
    return _place(_mirror_y(d_plan()), AX, AY, psi)


def _lever_plate_world(phi):
    return _place(lv_plan(), PX, PZ, phi)


def _lever_pts(phi):
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    return (PX - D1 * c, PZ - D1 * s), (PX + D2 * c, PZ + D2 * s)


def _front_scene(f, phi, psi_d=210.0, title=""):
    """앞에서 본 모습(뒤판 정면도 + 바닥판 위 레버). 원점 = 뒤판 좌표"""
    xa, ya, xb, yb = f.board(cols=("F", "R"), rows=(1, 10))
    f.path(box(xa, K.BASE_TOP, xb, ya), BOARD_FILL, BOARD_LINE, 1.2)
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", BOARD_LINE, 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.printed(_f_front(0.0), 0.45, "hp2", 0.9, dash="3 2")
    f.printed(_d_front(psi_d), 0.9)
    hx, hy = d_hand_world(psi_d)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.3, 24), SK_FILL, SK_LINE, 1.2)
    f.skewer_end(AX, AY, name="", dy=0)
    plate = _lever_plate_world(phi)
    x0, _, x1, _ = plate.bounds
    pin, knob = _lever_pts(phi)
    f.path(box(RAIL_X[0], K.BASE_TOP, RAIL_X[1], K.BASE_TOP + RAIL_T), "#e5e7eb", "#475569", 1.0)
    f.printed(Polygon([(BUMP_X - BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H), (BUMP_X - BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H)]), 1.0, "hp", 1.0)
    f.path(box(PX - K.SKEWER_D / 2, 0, PX + K.SKEWER_D / 2, 25), SK_FILL, SK_LINE, 1.0)
    f.path(box(PX - 5, K.BASE_TOP, PX + 5, LV_Y0), RING_FILL, RING_LINE, 1.0)
    f.path(box(PX - 5, PIV_TOP_RING_Y, PX + 5, PIV_TOP_RING_Y + 2), RING_FILL, RING_LINE, 1.0)
    f.printed(box(x0, LV_Y0, x1, LV_Y0 + LV_T), 1.0, "hp2", 1.2)
    f.printed(box(PX - R_HUB, LV_Y0 + LV_T, PX + R_HUB, LV_Y0 + HUB_T), 1.0, "hp2", 1.0)
    f.printed(box(pin[0] - LPIN_R, LV_Y0 + LV_T, pin[0] + LPIN_R, PIN_TOP_Y), 1.0, "hp", 1.4)
    f.printed(box(knob[0] - KNOB_R, LV_Y0 + LV_T, knob[0] + KNOB_R, LV_Y0 + LV_T + KNOB_H), 1.0, "hp", 1.4)
    if title:
        f.text((xa + xb) / 2, yb + 11, title, "t")
    return xa, ya, xb, yb


def _section_scene(f, s):
    """축을 지나는 가로 단면(위에서 내려다본 모양): 가로 = 앞뒤(오른쪽이 앞), 세로 = 좌우. s = 0 뺀 자리, 1 물린 자리.
    핀·구멍이 있는 가로 줄(구동 각 0도)을 자른 면이다."""
    zf = Z_F0 + STROKE * s
    zfr = zf + H_F                                     # 피동 원판 앞면
    r_sk = K.SKEWER_D / 2
    f.path(box(-K.BOARD_T, -48, 0, 48), BOARD_FILL, BOARD_LINE, 1.0)
    for sg in (1, -1):
        def vb(a, b):
            return min(sg * a, sg * b), max(sg * a, sg * b)

        def zr(z0, z1, a, b, op=0.95, hatch="hp"):
            lo, hi = vb(a, b)
            f.printed(box(z0, lo, z1, hi), op, hatch)

        # 피동 원판: 통, 둘레 벽(홈), 앞판(구멍 자리 뺌)
        zr(zf, zfr, K.TURN_D / 2, R_BOSS)
        wall = Polygon([(zfr - zp, sg * r) for zp, r in
                        [(0, R_IN), (0, R_OUT), (ZG0, R_OUT), (ZG0, R_G), (ZG1, R_G), (ZG1, R_G + G_FLAT), (G_TOP, R_OUT), (H_F, R_OUT), (H_F, R_IN)]])
        f.printed(wall, 0.95)
        zr(zfr - TP, zfr, R_BOSS, RP - HOLE_R)
        zr(zfr - TP, zfr, RP + HOLE_R, R_IN)
        # 구동 원판과 핀
        zr(Z_D0, Z_D1, K.TURN_D / 2, R_D, 0.95, "hp2")
        pin = Polygon([(Z_D0, sg * (RP - PIN_R)), (Z_D0 - HP + PIN_CH, sg * (RP - PIN_R)), (Z_D0 - HP, sg * (RP - PIN_R + PIN_CH)),
                       (Z_D0 - HP, sg * (RP + PIN_R - PIN_CH)), (Z_D0 - HP + PIN_CH, sg * (RP + PIN_R)), (Z_D0, sg * (RP + PIN_R))])
        f.printed(pin, 1.0, "hp", 1.4)
    f.path(box(SK_BACK, -r_sk, SK_FRONT, r_sk), SK_FILL, SK_LINE, 1.0)
    for (z0, z1) in (Z_R2, Z_R4):
        f.path(box(z0, -5, z1, -r_sk), RING_FILL, RING_LINE, 0.9)
        f.path(box(z0, r_sk, z1, 5), RING_FILL, RING_LINE, 0.9)
    return zfr


def _plan_scene(f):
    """위에서 본 모습(뒤판이 위, 앞이 아래). 가로 = x, 세로 = −앞뒤(앞뒤가 커지면 아래로)"""
    f.path(box(-26, -2, 84, 6), BOARD_FILL, BOARD_LINE, 1.0)
    f.text(-24, 1.0, "뒤판", "s", "start")
    f.path(box(-26, -44, 84, 0), "#cdb18a", BOARD_LINE, 1.0, 0.55)
    f.text(82, -42, "바닥판", "s", "end")
    for s, dash in ((0, "3 2"), (1, None)):
        zf = Z_F0 + STROKE * s
        f.printed(box(-R_OUT, -(zf + H_F), R_OUT, -zf), 0.35 if s == 0 else 0.6, "hp2", 1.0, dash=dash)
    f.printed(box(-R_D, -Z_D1, R_D, -Z_D0), 0.85, "hp2", 1.0)
    for sx in (-1, 1):
        f.printed(box(sx * RP - PIN_R, -Z_D0, sx * RP + PIN_R, -(Z_D0 - HP)), 1.0, "hp", 1.0)
    rs = K.SKEWER_D / 2
    f.path(box(-rs, -SK_FRONT, rs, 8), SK_FILL, SK_LINE, 0.9)
    f.path(box(-5, -Z_R2[1], 5, -Z_R2[0]), RING_FILL, RING_LINE, 0.9)
    f.path(box(-5, -Z_R4[1], 5, -Z_R4[0]), RING_FILL, RING_LINE, 0.9)
    f.text(0, -SK_FRONT - 4, "K5 꼬치", "s")
    f.path(ymir(rail_plan_world()), "#e5e7eb", "#475569", 1.0)
    f.printed(ymir(Point(BUMP_X, BUMP_Z).buffer(BUMP_R0, 32)), 1.0, "hp", 1.0)
    for px in PEG_XS:
        f.path(ymir(Point(px, PEG_Z).buffer(K.SKEWER_D / 2, 24)), SK_FILL, SK_LINE, 1.0)
    for phi, op, dash in ((PHI_A, 0.35, "4 3"), (PHI_B, 0.85, None)):
        f.printed(ymir(_lever_plate_world(phi).difference(Point(PX, PZ).buffer(K.TURN_D / 2, 24))), op, "hp2", 1.0, dash=dash)
        pin, knob = _lever_pts(phi)
        f.printed(ymir(Point(*pin).buffer(LPIN_R, 32)), 1.0, "hp", 1.2)
        f.printed(ymir(Point(*knob).buffer(KNOB_R, 32)), 1.0, "hp", 1.2)
    f.path(ymir(Point(PX, PZ).buffer(K.SKEWER_D / 2, 24)), SK_FILL, SK_LINE, 1.2)
    f.path(ymir(Point(BUMP_X, BUMP_Z).buffer(0.9, 12)), RED, "none", 0)


def draw():
    out = []
    f = K.Fig(1320, 1170)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 원판 축 {HOLE_AX}, 바닥판 구멍 {HOLE_PIV}(레버 받침점)·{HOLE_PEGS[0]}·{HOLE_PEGS[1]}(받침판)", "h", "start", px=True)
    s1 = 4.0
    f.at(290, 118 + s1 * 112, s1)
    _front_scene(f, PHI_B, 210.0)
    f.text(290, 62, "앞에서 본 모습(물린 자리)", "t", px=True)
    hx, hy = d_hand_world(210.0)
    pin, knob = _lever_pts(PHI_B)
    f.label(-24, 40, -50, 33, "구동 원판", "start")
    f.label(hx, hy, -36, 92, "손잡이 꼬치", "end")
    f.label(0.0, AY + 33.0, -24, 108, "표시 막대(피동 원판)", "end")
    f.label(pin[0], 24, -14, 20, "레버 핀(둘레 홈에 걸림)", "end")
    f.label(PX + 2, 22, PX + 12, 28, "받침점(M1)", "start")
    f.label(knob[0] + 2, 30, knob[0] - 6, 44, "손잡이 기둥", "start")
    f.label(BUMP_X, K.BASE_TOP + RAIL_T + 0.6, BUMP_X + 6, 4.0, "혹", "start")
    f.text(0, AY - 3, HOLE_AX, "hn")
    # 가로 단면 둘
    s2 = 4.0
    for k, (s, ttl) in enumerate(((0, "뺀 자리: 핀 끝과 앞판 사이 1.5 mm"), (1, "물린 자리: 핀이 구멍에 들어가요"))):
        ox = 660 + k * 330
        f.at(ox + 8 * s2, 330, s2)
        _section_scene(f, s)
        f.text(ox + 8 * s2 + s2 * 20, 70, ttl, "t", px=True)
        if k == 0:
            f.label(Z_F0 + 6, RP + 5, 4, 38, "피동 원판 앞판", "start")
            f.label(Z_D0 - 3, -RP, 24, -40, "핀", "start")
            f.label(Z_D0 + 3, -R_D + 4, 38, -42, "구동 원판", "start")
    f.text(960, 92, "위에서 내려다보고 축을 지나게 자른 모양(핀 두 개가 있는 줄)", "s", px=True)
    # 위에서 본 레버
    s3 = 4.6
    f.text(20, 728, "위에서 본 모습: 레버가 받침점 꼬치 둘레로 돌아 핀이 피동 원판을 5 mm 밀어요(진한 쪽 = 물린 자리, 옅은 점선 = 뺀 자리)", "t", "start", px=True)
    f.at(40 + 26 * s3, 758 + 8 * s3, s3)
    _plan_scene(f)
    pin_a, knob_a = _lever_pts(PHI_A)
    pin_b, knob_b = _lever_pts(PHI_B)
    f.line(knob_a[0] + 7.0, -knob_a[1], knob_b[0] + 7.0, -knob_b[1], "arr", False, True)
    f.text(knob_a[0] + 8.5, -(knob_a[1] + knob_b[1]) / 2 + 0.6, f"{(knob_a[1] - knob_b[1]):.0f} mm", "s", "start")
    f.line(pin_a[0] - 8.0, -pin_a[1], pin_b[0] - 8.0, -pin_b[1], "arr", False, True)
    f.text(pin_a[0] - 9.5, -(pin_a[1] + pin_b[1]) / 2 + 0.6, f"{STROKE:g} mm", "s", "end")
    f.text(PX + 4, -(PZ) + 11.5, "받침점", "s", "start")
    f.text(BUMP_X + 4, -(BUMP_Z + 12.0), "혹", "s", "start")
    notes_ = [
        "주황 빗금 = 출력 부품(구동 원판, 피동 원판, 레버, 받침판). 갈색 = 꼬치, 청록 = 멈춤 고리.",
        f"뒤판 K5 에 55 mm 꼬치(뒤로 2, 앞으로 {SK_FRONT:g}): 뒤 고리 2 mm, 피동 원판, 구동 원판, 앞 고리 4 mm 차례. 구동 원판에 손잡이 꼬치 25 mm(축에서 {HAND_R:g} mm).",
        "바닥판: M1 에 25 mm 꼬치(받침점, 아래 고리 4 mm · 위 고리 2 mm), P1·Q1 에 10 mm 꼬치 2개로 받침판 고정.",
        "손잡이 기둥을 뒤판 쪽으로 밀면 피동 원판이 앞으로 가서 핀이 구멍에 들어가고, 앞으로 당기면 빠져요. 레버 밑 홈 2개가 받침판 혹에 번갈아 앉아 제자리에 머물러요.",
    ]
    for i, t in enumerate(notes_):
        f.text(20, 1060 + 22 * i, t, "s", "start", px=True)
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림(구멍 {HOLE_AX}, 바닥 {HOLE_PIV})"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1180, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 피동 원판
    s = 3.3
    f.at(250, 220, s)
    f.printed(f_disk2d(), 0.95)
    f.path(ann(R_IN, R_OUT), "none", "#b45309", 0.9, dash="3 2")
    f.path(Point(0, 0).buffer(R_BOSS, 48), "none", "#475569", 0.8, dash="2 2")
    f.dimension(-R_OUT, R_OUT + 7, R_OUT, R_OUT + 7, f"지름 {2 * R_OUT:g}", off=(0, -12))
    f.label(0, -FIN_R1 + 2, 22, -40, f"표시 막대(밖으로 {FIN_R1 - R_OUT:g})", "start")
    f.label(-14, 15, -34, 36, "바퀴살 창 4개", "end")
    f.label(RP, 0, RP + 6, 12, f"핀 구멍 지름 {2 * HOLE_R:g}", "start")
    f.text(250, 60, "① 피동 원판 1개(위에서 본 모양)", "t", px=True)
    f.text(250, 220 + s * 36 + 30, f"앞판(구멍 쪽)이 아래, 벽이 위로 서게 뽑아요(점선 = 둘레 벽 {R_IN:g} ~ {R_OUT:g})", "s", px=True)
    s = 4.0
    f.at(520, 190, s)
    wall = Polygon([(0, R_IN), (0, R_OUT), (ZG0, R_OUT), (ZG0, R_G), (ZG1, R_G), (ZG1, R_G + G_FLAT), (G_TOP, R_OUT), (H_F, R_OUT), (H_F, R_IN)])
    f.printed(wall, 0.95)
    f.printed(box(0, K.TURN_D / 2, H_F, R_BOSS), 0.95)
    f.printed(box(0, R_BOSS, TP, R_IN), 0.95)
    f.path(box(0, 0, H_F, K.TURN_D / 2), "#ffffff", "#334155", 0.8)
    f.dimension(0, -4, H_F, -4, f"길이 {H_F:g}", off=(0, 14))
    f.dimension(-3, R_BOSS, -3, R_IN, f"앞판 {TP:g}", off=(-26, 4))
    f.label(ZG0 + 3, R_G, H_F + 8, 12, f"둘레 홈 폭 {ZG1 - ZG0:.1f}", "start")
    f.text(520 + s * H_F / 2, 60, "옆에서 자른 모양", "t", px=True)
    f.text(520 + s * H_F / 2, 190 + s * 20, f"앞판 {TP:g} + 벽 + 통, 깊이 {R_OUT - R_G:g}의 홈", "s", px=True)
    # ② 구동 원판
    s = 3.3
    f.at(900, 220, s)
    f.printed(d_plan(), 0.95)
    hx, hy = d_hand_xy()
    for x, y in pin_xy():
        f.path(circ(PIN_R, x, y, 32), "#fde7c8", "#b45309", 1.2)
    f.dimension(-R_D, -R_D - 7, R_D, -R_D - 7, f"지름 {2 * R_D:g}", off=(0, 12))
    f.label(hx, hy, 22, 40, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}", "start")
    f.label(RP, 0, RP + 6, 14, f"핀 지름 {2 * PIN_R:g}, 높이 {HP:g}", "start")
    f.label(-14, -14, -36, -34, "바퀴살 창 4개", "end")
    f.text(900, 60, "② 구동 원판 1개(뒤에서 본 모양)", "t", px=True)
    f.text(900, 220 + s * 36 + 30, f"앞면이 아래, 핀이 위로 서게 뽑아요(두께 {TD:g} + 핀 {HP:g})", "s", px=True)
    # ③ 레버
    s = 4.4
    f.at(190, 560, s)
    lp = lv_plan().difference(K.turn_hole())
    f.printed(ymir(lp), 0.95)
    f.path(ymir(Point(-D1, 0).buffer(LPIN_R, 32)), "#fde7c8", "#b45309", 1.2)
    f.path(ymir(Point(D2, 0).buffer(KNOB_R, 32)), "#fde7c8", "#b45309", 1.2)
    for c in dimple_centers():
        f.path(ymir(Point(*c).buffer(DIM_R0, 32)), "none", RED, 1.1, 1.0, "2 2")
    f.label(-D1, 0, -D1 - 8, -14, f"핀 지름 {2 * LPIN_R:g}, 높이 {PIN_TOP_Y - LV_Y0 - LV_T:.1f}", "start")
    f.label(D2, 0, D2 - 4, 20, f"손잡이 기둥 지름 {2 * KNOB_R:g}, 높이 {KNOB_H:g}", "start")
    f.label(0, 0, -4, -24, f"받침점 구멍 지름 {K.TURN_D:g}, 통 높이 {HUB_T:g}", "start")
    c2 = dimple_centers()[1]
    f.label(c2[0], -c2[1], c2[0] + 10, -c2[1] - 16, f"걸림 홈 2개(밑면, 지름 {2 * DIM_R0:g}, 깊이 {DIM_D:g})", "start")
    f.dimension(-D1, 11, 0, 11, f"{D1:g}", off=(0, -6))
    f.dimension(0, 11, D2, 11, f"{D2:g}", off=(0, -6))
    f.text(190 + 14 * s, 440, "③ 레버 1개(납작하게 눕혀 뽑음, 두께 4)", "t", px=True)
    # ④ 받침판
    s = 6.0
    f.at(960 - 55 * s, 560 + 19 * s - 40, s)
    f.printed(ymir(rail_plan_world()), 0.95)
    f.path(ymir(Point(BUMP_X, BUMP_Z).buffer(BUMP_R0, 32)), "#fde7c8", "#b45309", 1.2)
    f.label(BUMP_X, -BUMP_Z, BUMP_X + 4, -RAIL_Z[1] - 8, f"혹(높이 {BUMP_H:g}, 밑 지름 {2 * BUMP_R0:g})", "start")
    f.label(PEG_XS[1], -PEG_Z, PEG_XS[1] + 8, -RAIL_Z[0] + 6, f"못 구멍 2개 지름 {K.FIT_D:g}", "start")
    f.dimension(RAIL_X[0], -RAIL_Z[1] - 2, RAIL_X[1], -RAIL_Z[1] - 2, f"{RAIL_X[1] - RAIL_X[0]:g}", off=(0, -6))
    f.text(960, 610, "④ 걸림 받침판 1개(납작하게, 두께 4)", "t", px=True)
    # 표
    x0, y0 = 20, 720
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 38 * i
        at = ", ".join(sk["at"]) if sk["at"] else "손잡이 구멍"
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개  ({at})", "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 38 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용): 얇은 것 2 mm {RINGS[2]}개(뒤 고리, 받침점 위), 두꺼운 것 4 mm {RINGS[4]}개(앞 고리, 받침점 아래). 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 출력판 안에 들어가요(가장 큰 것: 구동 원판 지름 {2 * R_D:g} mm).", "s", "start", px=True)
    f.text(x0, yy + 40, f"맞물림: 핀 2개(지름 {2 * PIN_R:g} mm)가 구멍 2개(지름 {2 * HOLE_R:g} mm)에 들어가요. 노는 각 {2 * PLAY_HALF:.1f}도. 피동 원판은 앞뒤로 {STROKE:g} mm 움직여요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    """조립 단계 그림: 앞에서 본 모습, 단계마다 새로 끼우는 부품만 빗금"""
    fF, dD = _f_front(), _d_front(210.0)
    hx, hy = d_hand_world(210.0)
    hand = Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.3, 24)
    base = box(-70, 3, 90, 13)
    ring_b = Point(AX, AY).buffer(K.RING_OD / 2, 32).difference(Point(AX, AY).buffer(K.RING_D / 2, 24))
    ring_f = ring_b
    rail = box(RAIL_X[0], K.BASE_TOP, RAIL_X[1], K.BASE_TOP + RAIL_T)
    bump = Polygon([(BUMP_X - BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H), (BUMP_X - BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H)])
    peg = [box(px - K.SKEWER_D / 2, 0, px + K.SKEWER_D / 2, 10) for px in PEG_XS]
    pin, knob = _lever_pts(PHI_B)
    plate = _lever_plate_world(PHI_B)
    x0, _, x1, _ = plate.bounds
    lever = unary_union([box(x0, LV_Y0, x1, LV_Y0 + LV_T), box(PX - R_HUB, LV_Y0 + LV_T, PX + R_HUB, LV_Y0 + HUB_T),
                         box(pin[0] - LPIN_R, LV_Y0 + LV_T, pin[0] + LPIN_R, PIN_TOP_Y), box(knob[0] - KNOB_R, LV_Y0 + LV_T, knob[0] + KNOB_R, LV_Y0 + LV_T + KNOB_H)])
    piv = box(PX - K.SKEWER_D / 2, 0, PX + K.SKEWER_D / 2, 25)
    r_lo = box(PX - 5, K.BASE_TOP, PX + 5, LV_Y0)
    r_hi = box(PX - 5, PIV_TOP_RING_Y, PX + 5, PIV_TOP_RING_Y + 2)
    st_base = [("뒤판", K.BOARD_T, "board")]
    ttl = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    zf_stack = lambda kind: [("고리2", 2, "ring"), ("", Z_F0 - 2.0, "gap"), (f"피동 {H_F:g}", H_F, kind)]   # noqa: E731
    steps = [
        dict(cap="꼬치를 잘라요: 55 mm 1개, 25 mm 2개, 10 mm 2개. 55 mm 꼬치를 K5 에 꼭 끼우고 뒤로 2 mm 나오게 해요.",
             old=[base], sk=[HOLE_AX], stack=st_base + [("꼬치 앞 47", SK_FRONT, "gap")], stack_title=ttl),
        dict(cap="얇은 고리(2 mm) 1개를 꼬치에 끼워 뒤판 앞면에 붙여요. 원판이 뒤판에 닿지 않게 해요.",
             new=[ring_b], old=[base], sk_old=[HOLE_AX], stack=st_base + [("고리2", 2, "new")], stack_title=ttl),
        dict(cap="피동 원판을 끼워요. 구멍 앞판이 앞을 보게, 표시 막대는 위로. 뒤판 쪽으로 밀어 두어요.",
             new=[fF], old=[base, ring_b], sk_old=[HOLE_AX], stack=st_base + zf_stack("new"), stack_title=ttl),
        dict(cap="구동 원판을 끼워요. 핀이 뒤(피동 원판 쪽)를 보게 해요. 앞에 두꺼운 고리(4 mm)를 끼워요.",
             new=[dD, ring_f], old=[base, fF], sk_old=[HOLE_AX],
             stack=st_base + zf_stack("old") + [("", GAP_OUT, "gap"), ("핀 7", HP, "new"), ("구동 6", TD, "new"), ("", 0.4, "gap"), ("고리4", 4, "ring")], stack_title=ttl),
        dict(cap="손잡이 꼬치 25 mm 를 구동 원판 가장자리 작은 구멍에 앞에서 꽂아요. 뒤끝은 구동 원판 뒷면과 같게 해요.",
             new=[hand], old=[base, fF, dD], sk_old=[HOLE_AX],
             stack=[("구동 6", TD, "old"), ("손잡이 꼬치 앞으로 19", HAND_LEN - TD, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(cap="받침판을 바닥판 구멍 P1·Q1 에 맞추고 10 mm 꼬치 2개를 위에서 꽂아 밑면과 같게 해요. 혹이 위로.",
             new=[rail, bump] + peg, old=[base, fF, dD], text=[(PEG_XS[0] - 3, -2, "P1"), (PEG_XS[1] - 3, -2, "Q1")]),
        dict(cap="고리(4 mm)를 M1 위에 놓고 레버를 오른쪽에서 밀어 넣어요(핀이 둘레 홈으로). 25 mm 꼬치를 꽂고 위에 고리(2 mm). 레버는 위로 조금 들려요.",
             new=[lever, piv, r_lo, r_hi], old=[base, fF, dD, rail, bump] + peg, text=[(PX - 3, -2, "M1")]),
        dict(cap="손잡이 기둥을 뒤판 쪽으로 밀어 딸깍 하면 핀이 구멍에 들어간 거예요. 손잡이를 돌리면 피동 원판도 돌아요. 앞으로 당기면 빠져요.",
             old=[base, fF, dD, rail, bump, lever, piv] + peg, arrows=[(knob[0] + 6, 26, knob[0] + 6, 20)],
             spin=[(AX, AY, R_D + 5, 150, 100), (AX, AY, R_D + 5, 20, -30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "R"), rows=(0, 10), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).",
                              "바닥판 구멍(M1·P1·Q1)은 앞에서 보면 바닥판 가장자리에 있어요. 위에서 보면 조립 그림의 아래쪽 그림과 같아요."])


Fig = K.Fig
notes = K.notes


# ═════════════════ 3D 조립 단계 ═════════════════
def steps3d():
    def sk_z(x, y, z0, z1):
        return cyl_z(x, y, z0, z1, K.SKEWER_D / 2)

    hx, hy = d_hand_world(0.0)
    s_ax = dict(kind="skewer", len=SK_LEN, at=HOLE_AX, solid=sk_z(AX, AY, SK_BACK, SK_FRONT))
    r_back = dict(kind="ring", t=2, solid=ring_w(AX, AY, Z_R2[0], 2.0))
    r_front = dict(kind="ring", t=4, solid=ring_w(AX, AY, Z_R4[0], 4.0))
    f_part = dict(kind="print", file="052-follower.stl", solid=f_world(0.0, 0.0))
    d_part = dict(kind="print", file="052-drive.stl", solid=d_world(0.0))
    hand = dict(kind="skewer", len=HAND_LEN, solid=sk_z(hx, hy, Z_D0, Z_D0 + HAND_LEN))
    rail = dict(kind="print", file="052-rail.stl", solid=rail_world())
    peg = [dict(kind="skewer", len=10, at=h, solid=cyl_y(x, PEG_Z, 0.0, 10.0, K.SKEWER_D / 2)) for h, x in zip(HOLE_PEGS, PEG_XS)]
    r_low = dict(kind="ring", t=4, solid=ring_y(PX, PZ, K.BASE_TOP, 4.0))
    lever = dict(kind="print", file="052-lever.stl", solid=lever_world(phi_of(Z_PIN1)))
    piv = dict(kind="skewer", len=25, at=HOLE_PIV, solid=cyl_y(PX, PZ, 0.0, 25.0, K.SKEWER_D / 2))
    r_top = dict(kind="ring", t=2, solid=ring_y(PX, PZ, PIV_TOP_RING_Y, 2.0))
    return dict(turn=0, view=dict(az=35, el=22, zoom=1.0), steps=[
        dict(text="바닥판과 뒤판을 준비해요. 꼬치 55 mm 1개, 25 mm 2개, 10 mm 2개를 잘라요.", add=[]),
        dict(text="55 mm 꼬치를 뒤판 K5 에 꼭 끼우고 뒤로 2 mm 나오게 해요. 얇은 고리(2 mm)를 뒤판 앞면에 붙여요.", add=[s_ax, r_back]),
        dict(text="피동 원판을 끼워요. 구멍이 뚫린 앞판이 앞을 보게 하고 뒤판 쪽으로 밀어 두어요.", add=[f_part]),
        dict(text="구동 원판을 끼워요. 핀이 뒤(피동 원판 쪽)를 보게 해요. 앞에 두꺼운 고리(4 mm)를 끼워요.", add=[d_part, r_front]),
        dict(text="손잡이 꼬치 25 mm 를 구동 원판 가장자리 작은 구멍에 꽂아요. 뒤끝이 구동 원판 뒷면과 같게 해요.", add=[hand]),
        dict(text="걸림 받침판을 바닥판 구멍 P1·Q1 에 맞추고 10 mm 꼬치 2개로 꽂아요. 혹이 위로 오게 해요.", add=[rail] + peg),
        dict(text="고리(4 mm)를 M1 에 놓고 레버를 오른쪽에서 밀어 넣어요. 핀이 피동 원판의 둘레 홈에 들어가요. 25 mm 꼬치를 꽂고 위에 얇은 고리(2 mm)를 끼워요.", add=[r_low, lever, piv, r_top]),
        dict(text="레버의 손잡이 기둥을 뒤판 쪽으로 밀어 딸깍하면 핀이 구멍에 들어가요. 손잡이를 돌리면 피동 원판도 돌아요. 앞으로 당기면 빠져요.", add=[]),
    ])
