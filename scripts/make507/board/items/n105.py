# 105 나사 찍기 프레스 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m105.ts(kit/k104.ts 의 K105·screwPress105), 설계표 docs/mm507-sheets/105.md 를 따라 만듦.
# 몸체(거위목 틀) 속 암나사 덩이에 세 줄 오른나사가 꿰여 있다. 나사 위 끝의 손잡이 팔(플라이 바)을 위에서 보아 시계 방향으로 돌리면
# 나사가 돌면서 내려가 아래 끝의 머리로 누름 머리(램)를 눌러 모루 위로 찍는다. 누름 머리는 네모라서 안내 고리의 네모 홈 속에서 돌지 못하고
# 위아래로만 움직인다(나사 머리는 누름 머리 윗부분 홈 속에서 헛돈다). 거꾸로 돌리면 나사 머리가 홈의 턱을 걸어 누름 머리를 끌어 올린다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 이 파일의 입체는 모두 이 조립 좌표.
# 나사 축은 세로(y): x = X_AX, z = ZA. 나사 각 a(도): 위에서 보아 반시계 +. a = 0 이 맨 위, a = −300 이 모루에 닿은 자리.
# 나사처럼 세로축인 부품은 「로컬」(축 = z, 원점 = 축)으로 만들고 _up() 으로 세운다: 로컬 (x, y, z) → 조립 (X_AX + x, z + y0, ZA − y).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 105
NAME = "나사 찍기 프레스"
MODEL = "m105"
DEG = math.pi / 180

# ═════════════════ 3D 모델 치수(× 50 mm) ═════════════════
M_SX = -0.1 * K.UNIT             # 나사 축 x  −5
M_ZC = (0.275 + 0.30) * K.UNIT   # 나사 축 z(뒤판 앞면에서) 28.75
M_LEAD, M_STARTS, M_SWING, M_STROKE = 0.24 * K.UNIT, 3, 300.0, 0.2 * K.UNIT
M_SCREW_D = 0.2 * K.UNIT         # 나사 바깥 지름 10
M_BALL_R = 0.39 * K.UNIT         # 플라이 바 쇠공 가운데 반지름 19.5
M_LEG = (0.31 * K.UNIT, 0.61 * K.UNIT)   # 몸체 다리(축에서) 15.5 ~ 30.5

# ═════════════════ 자리 ═════════════════
X_AX = M_SX                      # 나사 축 x(모델 그대로) — 세로축이라 구멍 위일 필요가 없어요
ZA = 38.8                        # 나사 축 z: 손가락(지름 16 원기둥)이 한 바퀴 내내 뒤판에서 12 mm 이상, 꼬치는 앞 60 mm 이내가 되는 자리(모델 28.75 에서 앞으로)
BASE_FRONT = 48.0 - K.BOARD_FRONT  # 바닥판 앞 끝(stage.BASE_Z 앞 끝 48 을 뒤판 앞면 = 0 좌표로) 63

# ═════════════════ 나사(세 줄 오른나사, 사다리꼴 산) ═════════════════
STARTS = 3
PITCH = 6.0                      # 줄 사이(산 간격)
LEAD = STARTS * PITCH            # 한 바퀴에 나아가는 거리 18
R_O = 8.0                        # 나사 바깥 반지름(지름 16)
DEPTH = 1.5                      # 산 높이
R_ROOT = R_O - DEPTH             # 나사 골 반지름 6.5(지름 13)
CREST = 1.4                      # 나사 산마루 폭(축 방향)
FLANK = 46.5                     # 산 비탈(가로면에서 잰 각) — 세워 뽑아도 서포트 없음
CL_N = 0.35                      # 비탈 사이 틈(비탈에 수직, 한쪽)
C_AX = CL_N / math.cos(FLANK * DEG)   # 같은 틈을 축 방향으로 잰 것
RC = 0.4                         # 산마루·골 사이 틈(반지름 방향)
R_NC = R_ROOT + RC               # 암나사 산마루 반지름 6.9
R_NR = R_O + RC                  # 암나사 골 반지름 8.4
SWING = 300.0                    # 한 번 내려찍는 손잡이 각(모델과 같음)
STROKE = LEAD * SWING / 360.0    # 15

# ═════════════════ 높이 ═════════════════
FOOT_Y0, FOOT_Y1 = K.BASE_TOP, 14.0      # 몸체 발(모델의 바닥판)
ANVIL_Y1 = 26.0                          # 모루 윗면
RAM_S, RAM_L, RAM_CH = 17.0, 32.0, 1.0   # 누름 머리: 네모 한 변, 길이, 세로 모서리 깎기
U_GAP = 0.3                              # 누름 머리와 안내 홈 틈(한쪽)
HEAD_R, HEAD_T, HEAD_CONE = 5.5, 4.0, 2.0  # 나사 끝 머리(원판 + 45° 원뿔)
NECK_R = HEAD_R - HEAD_CONE              # 목 3.5
SL_G = 0.4                               # 머리·목과 누름 머리 홈 틈(반지름)
CAV_H = HEAD_T + 0.3                     # 머리 방 높이
LIP_T = 4.0                              # 턱 두께(거꾸로 억지로 돌릴 때 원뿔이 턱을 옆으로 벌리는 힘을 받게 3 → 4)
SL_FLOOR = RAM_L - (CAV_H + HEAD_CONE + LIP_T)   # 누름 머리 아래 끝에서 홈 바닥까지 22.7
G0, G1 = 43.0, 55.0                      # 안내 고리 높이
Y_TIP_DN = ANVIL_Y1 + SL_FLOOR           # 모루에 닿을 때 나사 끝 높이 48.7
Y_TIP0 = Y_TIP_DN + STROKE               # 맨 위(a = 0) 63.7
C0 = 76.0                                # 너트 칸 바닥판 아랫면(더 올리면 누름 머리 윗면이 여기 닿아 멈춰요)
FLOOR_T, CEIL_T = 5.0, 6.0
NUT_H, NUT_W = 18.0, 24.0                # 암나사 덩이 높이, 가로·앞뒤
N0 = C0 + FLOOR_T                        # 81
N1 = N0 + NUT_H                          # 99
POCKET_Y1 = N1 + 0.4
CT = POCKET_Y1 + CEIL_T                  # 몸체 맨 위 105.4
POCKET_G = 0.3                           # 너트 칸 틈(옆·뒤)
THREAD_Z0 = 13.0                         # 나사산 시작(나사 끝에서)
L_S = 60.0                               # 나사 끝 ~ 손잡이 팔 아랫면
HUB_R, HUB_H = 10.0, 12.0
BAR_W, BAR_T = 8.0, 6.0
KNOB_R, PAD_R, PAD_H = 18.3, 5.0, 10.0   # 손잡이 꼬치 구멍(쇠공 자리) 반지름(모델 19.5 — 손가락 자리와 앞 60 mm 사이에 맞춤), 쇠공 반지름·높이
FINGER_D, FINGER_L, FINGER_GAP = 16.0, 15.0, 12.0   # 손가락 원기둥 지름·감싸는 길이, 다른 것까지 띄울 거리
SK_KNOB = 30                             # 손잡이 꼬치
SCREW_HOLE_R = R_O + 0.8                 # 너트 칸 바닥·천장의 나사 구멍

# ═════════════════ 몸체 ═════════════════
CAGE_X = (X_AX - NUT_W / 2 - POCKET_G - 3.0, X_AX + NUT_W / 2 + POCKET_G + 3.0)
CAGE_Z1 = ZA + SCREW_HOLE_R * math.sqrt(2) + 2.5
LEG_X = (22.0, 36.0)
LEG_Z1 = 30.0                            # 다리·위 팔 앞뒤 두께(40 → 30: 응력이 낮아 살을 덜어요)
ARM_Y0 = 86.0
WIN = (25.0, 33.0, 36.0, 84.0)           # 다리 창(x0, x1, y0, y1) — 옆 3, 고정 꼬치 구멍까지 3.3
ARM_WIN = (13.3, 19.0, 89.0, 101.0)      # 위 팔 창(x0, x1, y0, y1) — 둘레 3 mm 이상
TUN_Z1 = ZA - 12.0 - 0.3 - 3.0 - (18.0 - 2.0) / 2   # 너트 칸 뒤 터널의 네모 윗면(뾰족 끝이 너트 칸 뒷벽에서 3 mm)
U_HALF = RAM_S / 2 + U_GAP               # 안내 홈 반폭 8.8
U_BACK = ZA - U_HALF                     # 안내 홈 뒷벽
PRONG_W = 4.5
GUIDE_X0 = X_AX - U_HALF - PRONG_W
Y_GATE = (G0 + G1) / 2
Z_GATE = ZA + RAM_S / 2 + 0.5 + K.FIT_D / 2      # 막이 꼬치(누름 머리 앞을 가로로 막음)
GUIDE_Z1 = Z_GATE + K.FIT_D / 2 * math.sqrt(2) + 2.5
SK_GATE = 35
GATE_X0 = GUIDE_X0 - 3.0                 # 막이 꼬치 왼끝(3 mm 나와 잡고 뺄 수 있게)
GATE_HOLE_X1 = GATE_X0 + SK_GATE + 0.5
FOOT_X0 = X_AX - 16.0
FOOT_Z1 = 52.0
ANVIL_HW = 10.0
ANVIL_Z = (8.0, 20.0)                    # 모루 뒤쪽 45° 비탈(높이 0 → 다 참)
PIN_HOLES = ("N2", "N8")                 # 몸체 고정 꼬치(뒤판 뒤에서 다리 속으로)
SK_PIN = 20
PIN_Z1 = SK_PIN - K.BOARD_T - 2.0        # 꼬치 앞 끝(뒤판 뒤로 2 mm 남김) 12

HAND_N = 10.0                    # 손 힘(뉴턴): 손잡이 꼬치 끝을 돌리는 쪽·옆으로 미는 힘
LAYER_OK = 10.0                  # 층 사이 응력 한계(제곱밀리미터당 뉴턴)
INLAYER_OK = 15.0                # 층을 따라가는 응력 한계
MU_LIST = (0.3, 0.5)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(r, z0, z1, r2=None, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, n).translate((0.0, 0.0, z0))


def bb_apart(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    return any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3))


def ovl(a, b):
    return 0.0 if bb_apart(a, b) else vol(a ^ b)


def _up(m, y0):
    """세로축 로컬(축 = z) → 조립(축 = 세로 y, 자리 X_AX·ZA, 로컬 z = 0 이 높이 y0)"""
    return tf(m, [[1, 0, 0, X_AX], [0, 0, 1, y0], [0, -1, 0, ZA]])


def _along_x(m):
    """로컬 (a, b, c) → 조립 (c, a, b): 2D (y, z) 모양을 x 방향으로 민 것"""
    return tf(m, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def teardrop(r, cx=0.0, cy=0.0, up=1.0, n=64):
    """둥근 구멍 + 한쪽(up 방향)이 45° 로 뾰족해지는 꼭지(뽑을 때 위가 되는 쪽) — 서포트 없이 뚫려요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + up * k), (cx, cy + up * r * math.sqrt(2)), (cx + k, cy + up * k)])
    return unary_union([Point(cx, cy).buffer(r, n), tri])


def cs(poly):
    return K.CM.cross_section(poly)


# ═════════════════ 나사산 ═════════════════
def _wrap(u):
    return (u + PITCH / 2) % PITCH - PITCH / 2


def r_screw(u):
    """나사(수나사) 축 단면: 산 가운데에서 축 방향 u 인 곳의 반지름"""
    return min(R_O, max(R_ROOT, R_O - (abs(_wrap(u)) - CREST / 2) / math.tan(FLANK * DEG)))


def r_nut(u):
    """암나사 빈 곳의 반지름: 수나사 산을 비탈마다 축 방향 C_AX(수직 CL_N) 넓히고, 산마루·골에 RC 를 둔 것"""
    return min(R_NR, max(R_NC, R_O - (abs(_wrap(u)) - CREST / 2 - C_AX) / math.tan(FLANK * DEG)))


def helix(rfun, z0, z1, shift=0.0, n=360, deg_per_div=3.0):
    """오른나사 몸(축 = 로컬 z, z0 ~ z1). 각 psi(반시계) 에서 반지름 rfun(z + shift − LEAD·psi/2π) — 단면을 비틀어 밀어 만듦"""
    pts = []
    for j in range(n):
        ps = 2 * math.pi * j / n
        r = rfun(z0 + shift - LEAD * ps / (2 * math.pi))
        pts.append((r * math.cos(ps), r * math.sin(ps)))
    h = z1 - z0
    tw = 360.0 * h / LEAD
    return mf.Manifold.extrude(cs(Polygon(pts)), h, int(math.ceil(tw / deg_per_div)), tw).translate((0.0, 0.0, z0))


# ═════════════════ 부품: 나사 + 손잡이 팔(한 몸) ═════════════════
@lru_cache(None)
def screw_local():
    """로컬: 축 = z, 나사 끝(머리 아랫면) z = 0, 손잡이 꼬치 구멍이 +x"""
    m = cyl(HEAD_R, 0.0, HEAD_T)
    m = m + cyl(HEAD_R, HEAD_T, HEAD_T + HEAD_CONE, NECK_R)                     # 머리 위 45° 원뿔
    m = m + cyl(NECK_R, HEAD_T + HEAD_CONE, THREAD_Z0 - (R_ROOT - 0.05 - NECK_R))   # 목
    m = m + cyl(NECK_R, THREAD_Z0 - (R_ROOT - 0.05 - NECK_R), THREAD_Z0, R_ROOT - 0.05)   # 목 → 골(45°)
    m = m + cyl(R_ROOT - 0.05, THREAD_Z0, L_S + 0.5)                             # 속(골보다 0.05 가늘게: 면이 겹치지 않게)
    m = m + helix(r_screw, THREAD_Z0, L_S + 0.5)
    m = m + cyl(HUB_R, L_S, L_S + HUB_H, n=96)
    m = m + bx(-KNOB_R, KNOB_R, -BAR_W / 2, BAR_W / 2, L_S + HUB_H - BAR_T, L_S + HUB_H)
    for sx in (-1, 1):
        m = m + cyl(PAD_R, L_S + HUB_H - PAD_H, L_S + HUB_H, n=64).translate((sx * KNOB_R, 0, 0))
    m = m - K.prism(K.fit_hole(KNOB_R, 0.0), L_S + HUB_H - PAD_H - 1.0, L_S + HUB_H + 1.0)
    return m


def y_tip(a):
    """나사 각 a(도) 일 때 나사 끝 높이 — 오른나사: 위에서 보아 시계(a < 0) 로 돌면 내려가요"""
    return Y_TIP0 + LEAD * a / 360.0


def screw_asm(a, dy=0.0, dx=0.0, dz=0.0):
    return _up(screw_local().rotate((0, 0, a)), y_tip(a) + dy).translate((dx, 0.0, dz))


def knob_local():
    z0 = L_S + HUB_H - PAD_H
    return cyl(K.SKEWER_D / 2, z0, z0 + SK_KNOB, n=32).translate((KNOB_R, 0, 0))


def knob_asm(a):
    return _up(knob_local().rotate((0, 0, a)), y_tip(a))


def knob_tip_local():
    return L_S + HUB_H - PAD_H + SK_KNOB


def screw_print():
    """뽑는 자세: 손잡이 팔 윗면이 바닥, 나사가 위로 섬(나사 끝이 맨 위)"""
    return tf(screw_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, L_S + HUB_H]])


# ═════════════════ 부품: 암나사 덩이(너트) ═════════════════
@lru_cache(None)
def nut_local():
    """로컬: 축 = z, 아랫면 z = 0. 나사산 자리는 나사가 a = 0 일 때와 맞물리게(같은 나선)"""
    m = bx(-NUT_W / 2, NUT_W / 2, -NUT_W / 2, NUT_W / 2, 0.0, NUT_H)
    cav = helix(r_nut, -1.0, NUT_H + 1.0, shift=N0 - Y_TIP0)
    m = m - cav
    # 아래·위 입구 45° 깎기(나사가 쉽게 들어가요)
    # 입구 원뿔은 암나사 산마루 반지름까지 내려와야 아래 입구에서 산마루가 갑자기 공중에 시작하지 않아요(45°)
    hc = R_NR + 0.6 - (R_NC - 0.05)
    m = m - cyl(R_NR + 0.6, -0.01, hc, R_NC - 0.05 - 0.01) - cyl(R_NC - 0.06, NUT_H - hc, NUT_H + 0.01, R_NR + 0.6)
    return m


def nut_asm(dy=0.0):
    return _up(nut_local(), N0 + dy)


def nut_print():
    return nut_local()


# ═════════════════ 부품: 누름 머리(램) ═════════════════
def ram_plan():
    s = RAM_S / 2
    c = RAM_CH
    return Polygon([(-s + c, -s), (s - c, -s), (s, -s + c), (s, s - c), (s - c, s), (-s + c, s), (-s, s - c), (-s, -s + c)])


@lru_cache(None)
def ram_local():
    """로컬: x·z = 조립과 같은 방향(축 원점), y = 아랫면(찍는 면)에서 위로.
    윗부분에 T 모양 홈: 앞에서 본 T(머리 방 + 45° 띠 + 목 홈)를 뒤(−z)로 트이게 민 것. 앞끝은 축에서 머리 방 반폭만큼(머리가 둥글어 그 속에서 돌아요)"""
    m = tf(K.prism(ram_plan(), 0.0, RAM_L), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    wh, wn = HEAD_R + SL_G, NECK_R + SL_G
    y_f, y_c, y_n = SL_FLOOR, SL_FLOOR + CAV_H, SL_FLOOR + CAV_H + HEAD_CONE
    tee = Polygon([(-wh, y_f), (wh, y_f), (wh, y_c), (wn, y_n), (wn, RAM_L + 1.0), (-wn, RAM_L + 1.0), (-wn, y_n), (-wh, y_c)])
    return m - K.prism(tee, -RAM_S, wh)


def ram_asm(y_bottom, dz=0.0):
    return ram_local().translate((X_AX, y_bottom, ZA + dz))


def ram_bottom(a):
    """누르는 자세(나사 끝이 홈 바닥에 닿음)에서 누름 머리 아랫면 높이"""
    return y_tip(a) - SL_FLOOR


def ram_print():
    """뽑는 자세: 앞면이 바닥(뒤로 트인 홈이 위로)"""
    return tf(ram_local(), [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, RAM_S / 2]])


# ═════════════════ 부품: 몸체(거위목 틀 + 너트 칸 + 안내 고리 + 발 + 모루) ═════════════════
def frame_plan_parts():
    """앞에서 본 몸체 조각(2D)과 각 앞뒤 범위"""
    cage = box(CAGE_X[0], C0, CAGE_X[1], CT)
    arm = box(CAGE_X[1] - 1.0, ARM_Y0, LEG_X[1], CT)
    rr = 12.0
    corner = box(LEG_X[1] - rr, CT - rr, LEG_X[1], CT).difference(Point(LEG_X[1] - rr, CT - rr).buffer(rr, 64))
    arm = arm.difference(corner)
    fil = box(LEG_X[0] - 6.0, ARM_Y0 - 6.0, LEG_X[0], ARM_Y0).difference(Point(LEG_X[0] - 6.0, ARM_Y0 - 6.0).buffer(6.0, 48))
    leg = box(LEG_X[0], FOOT_Y0, LEG_X[1], CT).difference(corner)
    guide = box(GUIDE_X0, G0, LEG_X[0] + 1.0, G1)
    foot = box(FOOT_X0, FOOT_Y0, LEG_X[1], FOOT_Y1)
    return dict(cage=(cage, CAGE_Z1), arm=(unary_union([arm, fil]), LEG_Z1), leg=(leg, LEG_Z1), guide=(guide, GUIDE_Z1), foot=(foot, FOOT_Z1))


@lru_cache(None)
def frame_asm():
    pp = frame_plan_parts()
    m = None
    for g, z1 in pp.values():
        p = K.prism(g, 0.0, z1)
        m = p if m is None else m + p
    # 모루: 앞에서 본 네모(x ±10, y 14 ~ 26), 뒤쪽은 45° 비탈 — 옆에서 본 모양 (y, z) 를 x 로 민 것
    prof = Polygon([(FOOT_Y1 - 0.01, ANVIL_Z[0]), (FOOT_Y1 - 0.01, FOOT_Z1), (ANVIL_Y1, FOOT_Z1), (ANVIL_Y1, ANVIL_Z[0] + (ANVIL_Y1 - FOOT_Y1))])
    anv = _along_x(K.prism(prof, X_AX - ANVIL_HW, X_AX + ANVIL_HW))
    m = m + anv
    # 너트 칸(앞으로 트임)
    m = m - bx(X_AX - NUT_W / 2 - POCKET_G, X_AX + NUT_W / 2 + POCKET_G, N0, POCKET_Y1, ZA - NUT_W / 2 - POCKET_G, CAGE_Z1 + 1)
    # 나사 구멍(바닥·천장): 앞쪽이 45° 로 뾰족(뽑을 때 위)
    m = m - _up(K.prism(teardrop(SCREW_HOLE_R, up=-1.0), 0.0, CT - C0 + 2.0), C0 - 1.0)
    # 안내 홈(앞으로 트임)
    m = m - bx(X_AX - U_HALF, X_AX + U_HALF, G0 - 1, G1 + 1, U_BACK, GUIDE_Z1 + 1)
    # 막이 꼬치 구멍(가로, x 방향): 왼쪽 갈래를 지나 오른쪽 갈래 속까지
    m = m - _along_x(K.prism(teardrop(K.FIT_D / 2, Y_GATE, Z_GATE), GATE_X0 - 5.0, GATE_HOLE_X1))
    # 다리 창(앞뒤로 뚫림)
    m = m - bx(WIN[0], WIN[1], WIN[2], WIN[3], -1.0, LEG_Z1 + 1.0)
    m = m - bx(ARM_WIN[0], ARM_WIN[1], ARM_WIN[2], ARM_WIN[3], -1.0, LEG_Z1 + 1.0)
    # 너트 칸 뒤 빈 터널(옆으로, 단면은 위가 뾰족) — 살 덜기
    tun = Polygon([(N0 + 1.0, 3.0), (N1 - 1.0, 3.0), (N1 - 1.0, TUN_Z1), ((N0 + N1) / 2, TUN_Z1 + (N1 - N0 - 2.0) / 2), (N0 + 1.0, TUN_Z1)])
    m = m - _along_x(K.prism(tun, CAGE_X[0] - 1.0, CAGE_X[1] - 2.5))
    # 고정 꼬치 구멍(뒤에서)
    for h in PIN_HOLES:
        hx, hy = K.hole(h)
        rh, zt = K.FIT_D / 2, PIN_Z1 + 0.5      # 꼭 끼는 구멍, 막힌 끝은 45° 원뿔(서포트 없음)
        m = m - (cyl(rh, -1.0, zt, n=48) + cyl(rh, zt, zt + rh - 0.1, 0.1, n=48)).translate((hx, hy, 0))
    return m


def frame_print():
    """뽑는 자세: 뒤판에 닿는 면(z = 0)이 바닥 — 조립 좌표 그대로"""
    return frame_asm()


# ═════════════════ 꼬치·무대 ═════════════════
def pin_skewer(h):
    hx, hy = K.hole(h)
    return K.prism(Point(hx, hy).buffer(K.SKEWER_D / 2, 32), -K.BOARD_T - 2.0, PIN_Z1)


def gate_skewer():
    return _along_x(K.prism(Point(Y_GATE, Z_GATE).buffer(K.SKEWER_D / 2, 32), GATE_X0, GATE_X0 + SK_GATE))


@lru_cache(None)
def statics():
    board = bx(-115, 115, K.BASE_TOP, 173, -K.BOARD_T, 0)
    for h in PIN_HOLES:
        hx, hy = K.hole(h)
        board = board - K.prism(K.fit_hole(hx, hy), -K.BOARD_T - 1, 1)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, BASE_FRONT), frame=frame_asm(), nut=nut_asm(),
                pin0=pin_skewer(PIN_HOLES[0]), pin1=pin_skewer(PIN_HOLES[1]), gate=gate_skewer())


NM = dict(board="뒤판", base="바닥판", frame="몸체", nut="암나사 덩이", pin0="고정 꼬치 " + PIN_HOLES[0], pin1="고정 꼬치 " + PIN_HOLES[1],
          gate="막이 꼬치", screw="나사", ram="누름 머리", knob="손잡이 꼬치")


def movers(a, ram_dy=0.0):
    """ram_dy < 0: 누름 머리가 나사 머리 원뿔에 매달린 자세(모루보다 낮게는 못 내려가요)"""
    return dict(screw=screw_asm(a), ram=ram_asm(max(ram_bottom(a) + ram_dy, ANVIL_Y1)), knob=knob_asm(a))


A_LIST = [0.0 - 30.0 * k for k in range(11)]      # 0 ~ −300°


# ═════════════════ 움직임·힘 ═════════════════
def r_contact():
    """비탈이 맞닿는 반지름 띠의 가운데"""
    return (max(R_ROOT, R_NC) + min(R_O, R_NR)) / 2


def lam():
    return math.atan(LEAD / (2 * math.pi * r_contact()))


def press_force(mu):
    """손 HAND_N 을 손잡이 꼬치(축에서 KNOB_R)에 돌리는 쪽으로 걸 때 누름 머리가 모루를 누르는 힘(뉴턴).
    나사 비탈 마찰(비탈 각 때문에 마찰이 1/cos 배) + 나사 끝 머리 바닥 마찰(반지름 2/3·머리)"""
    T = HAND_N * KNOB_R
    if mu == 0:
        return T * 2 * math.pi / LEAD
    phi = math.atan(mu / math.cos(FLANK * DEG))
    return T / (r_contact() * math.tan(lam() + phi) + mu * 2 / 3 * HEAD_R)


def mu_lock_drive():
    """나사를 돌려도 안 내려가기 시작하는 마찰 계수(λ + φ' = 90°)"""
    return math.cos(FLANK * DEG) * math.tan(math.pi / 2 - lam())


def mu_self_lock():
    """누르는 힘만으로 나사가 거꾸로 풀리지 않기 시작하는 마찰 계수(φ' = λ) — 나사산 비탈 마찰만"""
    return math.cos(FLANK * DEG) * math.tan(lam())


def mu_self_lock_head():
    """비탈 마찰 + 나사 끝 머리 바닥 마찰(반지름 2/3·머리)을 함께 볼 때 거꾸로 풀리지 않기 시작하는 마찰 계수:
    누르는 힘 F 가 나사를 거꾸로 돌리는 힘 F·r·tan(λ − φ') 와 머리 바닥 마찰 μ·F·(2/3)·머리 반지름이 같아지는 μ(이분법)"""
    def back(mu):
        phi = math.atan(mu / math.cos(FLANK * DEG))
        return r_contact() * math.tan(lam() - phi) - mu * 2 / 3 * HEAD_R
    lo, hi = 0.0, 1.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if back(mid) > 0:
            lo = mid
        else:
            hi = mid
    return hi


def lost_motion(tp, lp):
    """돌리는 방향을 바꿀 때 누름 머리가 움직이지 않는 거리·각: 나사산 위아래 틈 합 + 암나사 덩이가 칸 속에서 오르내리는 틈 + 나사 머리 홈 틈"""
    d_thread = tp["up"] + tp["dn"]
    d_nut = POCKET_Y1 - N1
    d = d_thread + d_nut + lp
    return dict(d_thread=d_thread, d_nut=d_nut, d_head=lp, d=d, deg=d / LEAD * 360.0)


def ram_jam():
    """누름 머리 끼임: (1) 나사 끝 마찰 돌림힘을 네모 홈 옆면이 받는 힘의 마찰이 누르는 힘을 다 먹는 마찰 계수,
    (2) 누르는 힘이 축에서 e 만큼 비켜 걸려 누름 머리가 홈 속에서 기울 때 잠기는 마찰 계수(안내 길이 ÷ 2e)"""
    r_e = 2 / 3 * HEAD_R
    mu1 = math.sqrt(RAM_S / (2 * r_e))            # 2 μ² r_e / s = 1
    e = SL_G + RC                                 # 머리 틈 + 나사 반지름 틈만큼 비켜 걸림
    mu2 = (G1 - G0) / (2 * e)
    tilt = 2 * U_GAP / (G1 - G0)
    return mu1, mu2, e, tilt


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이 × allow 만큼 45° 비탈 허용)보다 밖으로 나간 넓이(제곱밀리미터)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def thin_spots(m, dz=0.4, r=K.MIN_WALL / 2 - 0.03):
    """뽑는 자세 입체를 층마다 잘라, 지름 2 mm 원이 못 지나가는 가는 살(단면 − 단면을 r 만큼 깎았다 다시 불린 것)의 가장 큰 조각 넓이와 높이.
    모서리에서 깎여 나가는 부스러기(90도 모서리 0.2 제곱밀리미터 안팎)는 빼려고 1 제곱밀리미터 넘는 조각만 셈"""
    top = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    z = dz / 2
    while z < top:
        g = K.D.man_slice(m, z)
        if not g.is_empty:
            thin = g.difference(g.buffer(-r, 16).buffer(r, 16))
            for p in getattr(thin, "geoms", [thin]):
                if p.area > 1.0 and p.area > worst:
                    worst, at = p.area, z
        z += dz
    return worst, at


def _props(g):
    """단면(shapely, (u, v))의 넓이·도심·도심축 둘레 2차 모멘트(Iu = ∫(v−cv)², Iv = ∫(u−cu)²)·도심에서 가장 먼 거리"""
    A = g.area
    c = g.centroid
    gg = affinity.translate(g, -c.x, -c.y)
    Iu = Iv = 0.0
    for p in getattr(gg, "geoms", [gg]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            q = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                cr = x0 * y1 - x1 * y0
                Iu += cr * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
                Iv += cr * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    b = gg.bounds
    return dict(A=A, cu=c.x, cv=c.y, Iu=Iu, Iv=Iv, du=max(-b[0], b[2]), dv=max(-b[1], b[3]))


def _modulus(g):
    """단면 굽힘 단면 계수의 최솟값(굽히는 방향을 15° 씩 돌려 가며)"""
    best = 1e9
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        p = _props(r)
        best = min(best, p["Iu"] / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def slice_y(m, y):
    """수평면 y 로 자른 단면 → (x, z)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), -y)


def slice_x(m, x):
    """세로면 x 로 자른 단면 → (y, z)"""
    return K.D.man_slice(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), x)


def _flank_angles(sec):
    """축 면 단면에서 산마다 두 반지름(골 가까이·산마루 가까이)의 산 폭을 재어 비탈 각(가로면에서) = atan(폭 차 ÷ 2 ÷ 반지름 차)"""
    z0, z1 = THREAD_Z0 + 6.0 + 0.05, THREAD_Z0 + 6.0 + 2 * LEAD - 0.05
    r1, r2 = R_ROOT + 0.25, R_O - 0.25

    def widths(r):
        ln = LineString([(r, z0), (r, z1)]).intersection(sec)
        segs = [g for g in getattr(ln, "geoms", [ln]) if not g.is_empty and g.length > 0.05]
        return [(g.bounds[1] + g.bounds[3]) / 2 for g in segs], [g.length for g in segs]
    c1, w1 = widths(r1)
    c2, w2 = widths(r2)
    out = []
    for c, w in zip(c2, w2):
        k = min(range(len(c1)), key=lambda i: abs(c1[i] - c))
        if abs(c1[k] - c) < 0.5 and c1[k] - w1[k] / 2 > z0 + 0.01 and c1[k] + w1[k] / 2 < z1 - 0.01:
            out.append(math.degrees(math.atan2((w1[k] - w) / 2, r2 - r1)))
    return out


def thread_profile():
    """실제 나사 입체를 축을 지나는 면으로 잘라 오른쪽 윤곽에서 비탈 각(가로면에서)·산마루 폭·골 폭을 잰다"""
    m0 = screw_local() ^ cyl(20.0, THREAD_Z0 + 6.0, THREAD_Z0 + 6.0 + 2 * LEAD)
    angs = []
    for rot in (0.37, 61.13, 130.71):     # 축 면 세 군데(꼭짓점에 딱 걸리지 않게 조금 비낀 각)
        sec = K.D.man_slice(tf(m0.rotate((0, 0, rot)), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)     # (x, z)
        angs += _flank_angles(sec)
    sec = K.D.man_slice(tf(m0.rotate((0, 0, 0.37)), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    zc = THREAD_Z0 + 6.0 + LEAD
    ln = LineString([(R_O - 0.02, zc - LEAD / 2), (R_O - 0.02, zc + LEAD / 2)]).intersection(sec)
    crest = [g.length for g in getattr(ln, "geoms", [ln]) if not g.is_empty and g.length > 0.05]
    ln2 = LineString([(R_ROOT + 0.02, zc - LEAD / 2), (R_ROOT + 0.02, zc + LEAD / 2)]).difference(sec)
    gap = [g.length for g in getattr(ln2, "geoms", [ln2]) if not g.is_empty and 0.05 < g.length < PITCH]
    return min(angs), max(angs), min(crest), min(gap)


def nut_crest():
    """실제 암나사 덩이를 축 면으로 잘라 암나사 산마루 폭"""
    sec = K.D.man_slice(tf(nut_local().rotate((0, 0, 0.37)), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    z0, z1 = 3.0, NUT_H - 3.0              # 입구 원뿔에 깎인 곳은 빼고, 양 끝이 다 들어온 산만
    ln = LineString([(R_NC + 0.02, z0), (R_NC + 0.02, z1)]).intersection(sec)
    return min(g.length for g in getattr(ln, "geoms", [ln]) if not g.is_empty and g.length > 0.05 and g.bounds[1] > z0 + 0.01 and g.bounds[3] < z1 - 0.01)


def thread_play():
    """실제 나선 입체로 잰 틈: 나사를 축 방향(위·아래)·옆(x·z)으로 밀어 처음 닿는 거리"""
    sc = screw_asm(0.0)
    nut = nut_asm()
    slab = bx(-40, 40, N0 - 3, N1 + 3, -10, 80)
    sc = sc ^ slab

    def first(dv, lim=2.0):
        lo, hi = 0.0, lim
        for _ in range(14):
            mid = (lo + hi) / 2
            if ovl(sc.translate(tuple(mid * d for d in dv)), nut) > 1e-4:
                hi = mid
            else:
                lo = mid
        return lo
    return dict(up=first((0, 1, 0)), dn=first((0, -1, 0)), xp=first((1, 0, 0)), xn=first((-1, 0, 0)), zp=first((0, 0, 1)))


def shaft_stress():
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때: 나사가 가장 올라간 자리(a = 0)에서 너트 위끝부터 손잡이 팔까지 0.25 mm 마다 실제 나사 입체를 잘라
    굽힘 응력(나사를 세워 뽑아 층이 나사를 가로지르므로 층 사이 응력)을 잰 가장 큰 곳"""
    S_ = screw_local()
    tip = knob_tip_local()
    z = N1 - Y_TIP0
    best = None
    while z <= L_S + 1.0:
        s = K.D.man_slice(S_, z)
        Z = _modulus(s)
        arm = math.hypot(tip - z, KNOB_R)        # 옆으로 미는 힘(높이 tip − z)과 위아래로 미는 힘(축에서 KNOB_R) 중 어느 쪽 섞임이든 가장 센 것
        sig = HAND_N * arm / Z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, z=z, arm=arm, Z=Z, A=s.area)
        z += 0.25
    return best


def neck_stress():
    """거꾸로 돌려 누름 머리가 너트 칸 바닥에 닿았을 때: 손 HAND_N 이 만드는 당김(마찰 없음)을 나사 목·머리 원뿔이 받는 응력.
    목: 실제 입체를 0.1 mm 마다 잘라 가장 좁은 넓이. 턱: 머리 원뿔이 누름 머리 턱을 미는 띠(머리 둘레 × 턱 두께)의 전단"""
    F = press_force(0)
    S_ = screw_local()
    amin, zmin = 1e9, 0.0
    z = 0.2
    while z < THREAD_Z0:
        a_ = K.D.man_slice(S_, z).area
        if a_ < amin:
            amin, zmin = a_, z
        z += 0.1
    lip_shear = F / (math.pi * (NECK_R + SL_G + HEAD_R + SL_G) / 2 * 1.0 * LIP_T)   # 턱이 둘레의 절반(뒤로 트임)만 받는다고 봄
    return dict(F=F, neck=F / amin, amin=amin, z=zmin, lip=lip_shear)


def arm_stress():
    """손 HAND_N 을 손잡이 꼬치 끝에 어느 쪽으로 걸 때 손잡이 팔(나사와 한 몸, 팔 윗면을 바닥에 두고 세워 뽑아 층 = 나사 축에 수직인 면)의 응력.
    (1) 팔 뿌리: 허브 바깥 ~ 쇠공 자리 사이를 0.3 mm 마다 세로면으로 잘라(실제 입체) 굽힘(층을 따라감)과 비틂(층 사이 전단)
    (2) 쇠공 자리 아래 고리(팔 밑으로 내려온 부분): 꼬치가 구멍 두 끝을 지레처럼 누르는 힘(아래 끝 = 손 × 내민 길이 ÷ 구멍 길이)을 가로로 잘라 층 사이 굽힘
    (3) 쇠공 자리 구멍 둘레 살: 위 끝 힘(손 × (내민 길이 + 구멍 길이) ÷ 구멍 길이)을 구멍 양옆 살이 위 1/3 길이로 받는 당김(층을 따라감)"""
    S_ = screw_local()
    zt = knob_tip_local()
    z_pad0, z_bar0, z_top = L_S + HUB_H - PAD_H, L_S + HUB_H - BAR_T, L_S + HUB_H
    P = HAND_N
    # (1) 팔 뿌리
    root = dict(sig=0.0, tau=0.0, x=0.0)
    xs = HUB_R + 0.2
    rot = tf(S_, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])       # (x, y, z) → (y, z, x)
    while xs < KNOB_R - PAD_R - 0.2:
        g = K.D.man_slice(rot, xs)                                 # (y, z)
        p = _props(g)
        lt = KNOB_R - xs
        lz = zt - p["cv"]
        s_t = P * lt * p["du"] / p["Iv"]                           # 돌리는 쪽(가로)으로: 세로축 둘레 굽힘
        s_rv = P * math.hypot(lz, lt) * p["dv"] / p["Iu"]          # 반지름·위아래 쪽: 가로축 둘레 굽힘
        b0, b1 = g.bounds[2] - g.bounds[0], g.bounds[3] - g.bounds[1]
        bb_, tt_ = max(b0, b1), min(b0, b1)
        tau = P * lz / ((1 / 3) * (1 - 0.63 * tt_ / bb_) * bb_ * tt_ * tt_)   # 돌리는 쪽 힘이 높이 lz 에 걸려 팔을 비틂
        sig = max(s_t, s_rv)
        if sig > root["sig"]:
            root.update(sig=sig, x=xs)
        root["tau"] = max(root["tau"], tau)
        xs += 0.3
    # (2) 쇠공 자리 아래 고리
    a_out = zt - z_top
    r_bot = P * a_out / PAD_H
    r_top = P * (a_out + PAD_H) / PAD_H
    ring = 0.0
    disc = circ(PAD_R + 0.6, 64, KNOB_R, 0.0)
    z = z_pad0 + 0.25
    while z < z_bar0:
        g = K.D.man_slice(S_, z).intersection(disc)
        ring = max(ring, r_bot * (z - z_pad0) / _modulus(g) + r_bot / g.area)
        z += 0.25
    # (3) 구멍 둘레 살
    w = PAD_R - K.FIT_D / 2
    hoop = r_top / (2 * w * PAD_H / 3)
    return dict(root=root, ring=ring, hoop=hoop, r_top=r_top, r_bot=r_bot, w=w, a_out=a_out)


def lip_spread():
    """맨 위 멈춤(누름 머리 윗면이 너트 칸 바닥에 닿음)에서 손 HAND_N 으로 억지로 더 돌릴 때(마찰 없음 = 가장 센 당김 F):
    45도 원뿔이 누름 머리 턱 양쪽을 F/2 씩 옆으로 벌려요. 벌리는 힘은 두 길로 나뉘어요 —
    (가) 홈 옆벽(두께 = 누름 머리 반폭 − 머리 홈 반폭)이 홈 바닥에서 외팔로(폭은 높이의 두 배만 일한다고 봄, 층을 따라가는 굽힘),
    (나) 턱(목 홈 옆, 두께 = 반폭 − 목 홈 반폭, 높이 = 턱 두께)이 앞벽에서 외팔로(누름 머리는 앞면을 바닥에 뽑아 이 굽힘은 층 사이).
    두 길의 굳기(3EI/L³) 비로 나눈 힘으로 각 응력, 한 길이 혼자 다 받을 때 값도 함께"""
    F = press_force(0)
    fh = F / 2
    t1 = RAM_S / 2 - (HEAD_R + SL_G)
    h1 = CAV_H + HEAD_CONE / 2
    b1 = min(2 * h1, (HEAD_R + SL_G) + RAM_S / 2)
    I1 = b1 * t1 ** 3 / 12
    t2 = RAM_S / 2 - (NECK_R + SL_G)
    h2 = LIP_T
    L2 = HEAD_R + SL_G
    I2 = h2 * t2 ** 3 / 12
    k1, k2 = 3 * I1 / h1 ** 3, 3 * I2 / L2 ** 3
    f1, f2 = fh * k1 / (k1 + k2), fh * k2 / (k1 + k2)
    s1, s2 = f1 * h1 * t1 / 2 / I1, f2 * L2 * t2 / 2 / I2
    a1, a2 = fh * h1 * t1 / 2 / I1, fh * L2 * t2 / 2 / I2
    bear = F / ram_top_contact()
    return dict(F=F, s1=s1, s2=s2, a1=a1, a2=a2, bear=bear)


def ram_top_contact():
    """맨 위 멈춤에서 누름 머리 윗면이 너트 칸 바닥 아랫면에 실제로 닿는 넓이(누름 머리 윗면 단면 − 바닥의 나사 구멍)"""
    top = slice_y(ram_asm(ram_bottom(0.0)), ram_bottom(0.0) + RAM_L - 0.05)
    floor = slice_y(frame_asm(), C0 + 0.05)
    return top.intersection(floor).area


def frame_stress():
    """나사 축에서 누르는 힘 F(마찰 없음, 손 HAND_N) 이 몸체 위(너트 칸)를 위로, 아래(모루)를 아래로 밀 때 거위목 틀의 단면 응력.
    실제 몸체 입체를 다리(수평 단면 세 곳)·위 팔·발(세로 단면)에서 잘라 축 힘 + 굽힘(두 방향) + 비틂으로 셈"""
    F = press_force(0)
    m = frame_asm()
    out = []
    for y in (32.0, 62.0, 84.0):
        g = slice_y(m, y).intersection(box(LEG_X[0] - 0.1, -10, 60, 100))
        p = _props(g)
        ex, ez = X_AX - p["cu"], ZA - p["cv"]
        sig = F / p["A"] + abs(F * ex) * p["du"] / p["Iv"] + abs(F * ez) * p["dv"] / p["Iu"]
        out.append(("다리", f"높이 {y:g}", sig, 0.0))
    for nm, x, yr in (("위 팔", 17.0, (80.0, 200.0)), ("발", 14.0, (0.0, 27.0))):
        g = slice_x(m, x).intersection(box(yr[0], -10, yr[1], 100))     # (y, z)
        p = _props(g)
        M = abs(F * (x - X_AX))
        sig = M * p["du"] / p["Iv"]
        T = abs(F * (ZA - p["cv"]))
        b0, b1 = g.bounds[2] - g.bounds[0], g.bounds[3] - g.bounds[1]
        bb, tt = max(b0, b1), min(b0, b1)
        tau = T / ((1 / 3) * (1 - 0.63 * tt / bb) * bb * tt * tt)
        out.append((nm, f"x = {x:g}", math.sqrt(sig * sig + 3 * tau * tau), tau))
    # 너트 칸 천장: 너트가 밀어 올리는 F 를 옆벽 사이(단순 받침) 보로 — 나사 구멍 한가운데 세로 단면
    g = slice_x(m, X_AX).intersection(box(N1, -10, CT + 1, 100))
    p = _props(g)
    span = NUT_W + 2 * POCKET_G
    out.append(("너트 칸 천장", "나사 구멍 가운데", F * span / 8 * p["du"] / p["Iv"], 0.0))
    return F, out


def pin_stress():
    """손 HAND_N 을 손잡이 꼬치 끝에 옆으로(x·z) 밀거나 돌릴 때 고정 꼬치 둘이 받는 힘(몸체를 단단한 덩어리로 보고, 발 앞 모서리가 받침점).
    찍는 힘은 몸체 속에서 너트 칸 → 거위목 → 모루로 닫혀 꼬치에는 가지 않아요"""
    ytop = y_tip(0.0) + knob_tip_local()
    (x0, y0), (x1, y1) = K.hole(PIN_HOLES[0]), K.hole(PIN_HOLES[1])
    # x 로 밀기: 두 꼬치 x 방향 힘의 짝
    f2 = HAND_N * (ytop - y0) / (y1 - y0)
    f1 = abs(HAND_N - f2)
    fx = max(f1, f2)
    # z 로 밀기(앞으로): 발 앞 모서리(z = FOOT_Z1, y = 8) 둘레로 넘어지려 함 — 꼬치 두 개가 위아래(y) 힘으로 막음
    fz = HAND_N * (ytop - K.BASE_TOP) / FOOT_Z1 / 2
    # 돌리는 돌림힘(손 × KNOB_R): 꼬치가 축에서 떨어진 거리로 받음
    d_ = math.hypot(x0 - X_AX, ZA - PIN_Z1 / 2)
    ft = HAND_N * KNOB_R / d_ / 2
    f = max(fx, fz, ft)
    A = math.pi * (K.SKEWER_D / 2) ** 2
    return dict(fx=fx, fz=fz, ft=ft, tau=f / A, bear=f / (K.SKEWER_D * PIN_Z1), ytop=ytop)


# ═════════════════ 안내 글 ═════════════════
STEP_TEXT = [
    f"무대를 그대로 세워 둬요. 꼬치를 표대로 잘라요: {SK_PIN} mm 2개, {SK_GATE} mm 1개, {SK_KNOB} mm 1개예요. 자른 끝은 사포로 다듬어요.",
    f"몸체를 바닥판 위에 세우고 뒤판에 딱 붙여요. 뒤판 뒤에서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 구멍에 {SK_PIN} mm 꼬치를 하나씩 꽂아 몸체 다리 속까지 밀어 넣어요.",
    "암나사 덩이(너트, 안쪽에 나사산이 파인 네모 덩이)를 몸체 위쪽 네모 칸에 앞에서 끝까지 밀어 넣어요. 가운데 구멍이 위아래 구멍과 맞게 해요.",
    "나사를 손잡이 팔이 위로 오게 들고, 몸체 맨 위 구멍에 끝을 넣어요. 위에서 보아 시계 방향으로 돌리면 나사가 암나사 덩이를 지나 아래로 내려가요. "
    "나사 끝 머리 아랫면이 안내 고리 위 끝보다 1 cm쯤 위에 오면 멈춰요.",
    "누름 머리(램, 아래로 찍는 네모 기둥)를 홈이 뒤로 가게 들고, 안내 고리의 네모 홈에 앞에서 밀어 넣어요. 이때 나사 끝 머리가 누름 머리 윗부분 홈에 쏙 들어가요.",
    f"{SK_GATE} mm 꼬치를 안내 고리 왼쪽 옆 구멍에 꽂아 누름 머리 앞을 지나 오른쪽 구멍 끝까지 밀어 넣어요. 누름 머리가 앞으로 빠지지 않아요.",
    f"{SK_KNOB} mm 꼬치를 손잡이 팔 끝의 구멍에 위에서 끝까지 꽂아요. 이것이 손잡이예요.",
    f"손잡이를 위에서 보아 시계 방향으로 돌려요. 거의 한 바퀴(300도) 돌리면 누름 머리가 {STROKE:g} mm 내려와 모루(찍을 재료를 받치는 쇠 받침)에 닿고, 조금 더 돌리면 꽉 눌러요. "
    "손을 떼면 누름 머리가 그대로 있거나, 나사산이 미끄러우면 조금 되돌아 풀려요. 둘 다 고장이 아니에요.",
    "이번에는 반대로(위에서 보아 시계 반대 방향) 돌려요. 처음 40도쯤은 누름 머리가 움직이지 않고 헛돌아요. 나사산 사이, 암나사 덩이와 칸 사이, "
    "나사 머리와 누름 머리 홈 사이에 일부러 둔 틈 때문이에요. 그다음 누름 머리가 올라와요. 누름 머리 윗면이 위쪽 칸 밑에 닿으면 멈추고, 더 억지로 돌리지 않아요.",
]

GUIDE = dict(
    principle="나사는 돌면서 나아가요. 손잡이를 한 바퀴 돌리면 나사가 한 바퀴의 둘레만큼 먼 길을 돌아 겨우 18 mm 내려가요. "
              "손이 먼 길을 움직이고 누름 머리는 짧게 움직이니, 손으로 미는 힘보다 훨씬 센 힘으로 아래를 눌러요. "
              "누름 머리는 네모라서 돌지 못하고 위아래로만 움직여요. 도는 움직임이 곧은 움직임으로 바뀌는 거예요. "
              "나사가 크게 비스듬해서 마찰이 작으면 누르는 힘에 밀려 나사가 거꾸로 돌 수도 있어요. 그래서 찍고 손을 떼면 그대로 있을 때도, 조금 되돌아 풀릴 때도 있어요.",
    steps=STEP_TEXT,
    ask=[f"손잡이를 한 바퀴 돌리면 누름 머리는 몇 mm 내려가나요? 나사산이 한 줄뿐이고 산과 산 사이가 {PITCH:g} mm 그대로라면 한 바퀴에 몇 mm 내려갈까요?",
         "손잡이 꼬치를 축에서 더 멀리 달면 누르는 힘은 어떻게 바뀔까요? 그 대신 무엇을 더 해야 하나요?"],
    simplify=[
        f"모델(책의 기계를 본뜬 3D 설계)의 나사는 지름 10 mm 에 한 바퀴 12 mm 나아가는 세 줄 나사라서 산과 산 사이가 4 mm 밖에 안 돼요. 그 4 mm 안에 나사 산, 암나사 산, 둘 사이 틈을 다 넣으면 "
        "산이 너무 얇아 부서지거나, 틈이 모자라 출력하면 서로 붙어 버려요. 프린터로 튼튼하게 뽑으려면 산 사이가 6 mm 는 있어야 해서, "
        f"한 바퀴 나아가는 거리를 {LEAD:g} mm 로 키웠어요. 나사가 비스듬한 정도를 모델과 맞추려고 지름도 {2 * R_O:g} mm 로 키웠어요(가는 나사는 손잡이를 옆으로 밀 때 부러지기도 쉬워요). "
        f"세 줄인 것은 그대로예요. 그래서 손잡이를 300도 돌리면 모델은 10 mm, 여기서는 {STROKE:g} mm 내려가요.",
        "나사산은 단면이 사다리꼴이고 비탈이 45도보다 조금 더 가팔라서, 나사와 암나사 덩이를 세워 뽑아도 받침(서포트)이 필요 없어요. 나사산 사이에는 종이 세 장 두께쯤의 틈을 두었어요.",
        "모델은 너트가 몸체와 한 덩이지만, 나사산이 세워져야 잘 뽑혀서 암나사 덩이를 따로 뽑아 몸체의 네모 칸에 끼워요. 네모라서 돌지 않아요.",
        "모델의 누름 머리는 둥근 기둥이에요. 여기서는 나사와 함께 돌지 않게 네모 기둥으로 하고, 안내 고리를 앞이 트인 네모 홈으로 바꿔 꼬치 하나로 앞을 막았어요. "
        "나사 끝 머리는 누름 머리 윗부분의 뒤로 트인 홈에 걸려 있어서, 내려갈 때는 누르고 올라갈 때는 끌어 올려요.",
        f"몸체(거위목 틀, 목이 굽은 모양의 틀)는 모델처럼 오른쪽으로 나가 아래로 굽은 모양이에요. 나사가 굵어진 만큼 다리를 축에서 조금 더 멀리 두었고, 뒤판에 붙도록 뒤쪽을 두껍게 해서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 꼬치 둘로 고정해요.",
        f"나사 축을 모델보다 {ZA - M_ZC:.0f} mm 앞으로 옮기고, 손잡이 팔 끝(모델에서 쇠공이 달린 곳)을 축에서 {KNOB_R:g} mm 로 모델({M_BALL_R:g} mm)보다 조금 줄였어요. "
        "손잡이를 쥔 손가락이 한 바퀴 내내 뒤판에 부딪히지 않으면서 손잡이 꼬치가 무대 앞쪽 너머로 나가지 않게 하려고요.",
        "모델의 찍을 재료(구리와 아연으로 만든 얇은 금속 원판인 놋쇠)는 빼고, 누름 머리가 모루에 닿는 데까지만 움직여요.",
    ],
    note="몸체는 뒤판에 닿는 면을 바닥에 놓고 뽑아요. 나사는 손잡이 팔 윗면을 바닥에 놓아 나사가 위로 서게, 암나사 덩이는 그대로 세워서, "
         "누름 머리는 앞면을 바닥에 눕혀 뽑아요. 모두 받침(서포트)이 필요 없어요. 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "나사가 뻑뻑하면 나사산에 연필심 가루를 문질러요.",
)

PARTS = [
    dict(file="105-frame.stl", label="몸체(거위목 틀, 너트 칸·안내 고리·모루 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트 없음)"),
    dict(file="105-screw.stl", label="세 줄 나사 + 손잡이 팔(한 몸)", count=1, make=screw_print,
         pose="손잡이 팔 윗면을 바닥에 놓고 나사가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="105-nut.stl", label="암나사 덩이(너트)", count=1, make=nut_print, pose="구멍이 위를 보게 세워 뽑아요(서포트 없음)"),
    dict(file="105-ram.stl", label="누름 머리(램)", count=1, make=ram_print, pose="앞면을 바닥에 눕혀 홈이 위로 오게 뽑아요(서포트 없음)"),
]
SKEWERS = [
    dict(len=SK_PIN, count=2, use="몸체 고정(뒤판 뒤에서 몸체 다리 속까지)", at=list(PIN_HOLES)),
    dict(len=SK_GATE, count=1, use="막이 꼬치(안내 고리 옆 구멍에 가로로 꽂아 누름 머리 앞을 막아요)", at=[]),
    dict(len=SK_KNOB, count=1, use="손잡이(손잡이 팔 끝 구멍에 위에서 꽂아요)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 그림 ═════════════════
COL = dict(frame=("#e2e8f0", "#475569"), nut=("#fde68a", "#a16207"), screw=("#fdba74", "#c2410c"), ram=("#bfdbfe", "#1d4ed8"))
SKC = ("#d9b47a", "#6b4f2a")


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """오른쪽에서 본 모습: (z, y)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _scene(a):
    S = statics()
    M = movers(a)
    return dict(frame=S["frame"], nut=S["nut"], screw=M["screw"], ram=M["ram"], knob=M["knob"], gate=S["gate"],
                pin0=S["pin0"], pin1=S["pin1"])


def _draw_view(f, sc, view, keys=None):
    fn = _front if view == "front" else _side
    order = ["frame", "nut", "ram", "gate", "screw", "knob"] if view == "front" else ["frame", "nut", "ram", "screw", "knob", "gate", "pin0", "pin1"]
    for k in order:
        if keys and k not in keys:
            continue
        g = fn(sc[k])
        if k in COL:
            f.path(g, COL[k][0], COL[k][1], 1.1, 0.92)
        else:
            f.path(g, SKC[0], SKC[1], 0.9)


def draw_assembly():
    C = K.D.C
    a0 = -150.0
    f = K.Fig(960, 900)
    f.text(20, 28, f"{NO:03d} 나사 찍기 프레스 조립 — 앞에서 본 모습(왼쪽)과 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(345, 660, 3.0)
    f.board(cols=("F", "Q"), rows=(1, 15))
    sc = _scene(a0)
    _draw_view(f, sc, "front")
    for h in PIN_HOLES:
        x, y = K.hole(h)
        f.skewer_end(x, y, name=h, dy=-11.0)
    yb = y_tip(a0) + L_S + HUB_H
    f.arc_arrow(X_AX, yb + 4, 26, 330, 200)
    f.label(X_AX - 18, yb + 6, -66, yb + 22, "손잡이 팔(나사와 한 몸)", "end")
    f.label(X_AX + KNOB_R * math.cos(a0 * DEG), yb + 14, 40, yb + 30, "손잡이 꼬치 30 mm", "start")
    f.label(CAGE_X[0] + 2, (N0 + N1) / 2, -66, (N0 + N1) / 2 + 4, "암나사 덩이(너트)", "end")
    f.label(X_AX + 4, N0 - 6, -66, 72, "세 줄 나사", "end")
    f.label(X_AX - RAM_S / 2 + 1, ram_bottom(a0) + 8, -66, 40, "누름 머리(램)", "end")
    f.label(GUIDE_X0 + 1, Y_GATE, -66, 56, "안내 고리 + 막이 꼬치", "end")
    f.label(X_AX - ANVIL_HW + 2, 20, -66, 16, "모루", "end")
    f.label(LEG_X[1] - 2, 70, 52, 70, "몸체(거위목 틀)", "start")
    f.dimension(X_AX + RAM_S / 2 + 3, ANVIL_Y1, X_AX + RAM_S / 2 + 3, ANVIL_Y1 + STROKE, "", (0, 0))
    f.text(X_AX + RAM_S / 2 + 5, ANVIL_Y1 + STROKE / 2 - 1, f"{STROKE:g} mm", "s", "start")
    # 옆모습
    f.at(735, 660, 3.0)
    zx0 = -K.BOARD_T
    f.path(box(zx0, 3, 0, 170), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-20, 0, 66, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
    _draw_view(f, sc, "side")
    f.line(60, 0, 60, 170, "dim", extra=' stroke-dasharray="4 3"')
    f.text(60, 172, "뒤판 앞 60 mm", "s")
    zk = ZA - KNOB_R
    f.line(0, 165, zk - K.SKEWER_D / 2, 165, "dim", True, True)
    f.text(zk / 2, 159, f"{zk - K.SKEWER_D / 2:.1f}", "s")
    f.text(25, -9, "왼쪽 = 뒤판, 오른쪽 = 앞", "s")
    f.text(0, -9, "", "s")
    K.notes(f, 760, [
        "● 회색 = 몸체, 노랑 = 암나사 덩이, 주황 = 나사 + 손잡이 팔, 파랑 = 누름 머리, 갈색 = 꼬치. 파란 글자 = 꼬치를 꽂는 구멍.",
        f"● 몸체는 바닥판 위에 서서 뒤판에 붙고, 뒤판 뒤에서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 에 꽂은 20 mm 꼬치가 다리를 잡아요.",
        f"● 손잡이를 위에서 보아 시계 방향으로 300도 돌리면 누름 머리가 {STROKE:g} mm 내려와 모루에 닿아요. 반대로 돌리면 올라와요.",
        f"● 옆모습: 손잡이 꼬치는 한 바퀴 내내 뒤판에서 {zk - K.SKEWER_D / 2:.1f} mm 이상(꼬치를 쥔 손가락과 뒤판 사이 {zk - FINGER_D / 2:.1f} mm), 앞으로는 {ZA + KNOB_R + K.SKEWER_D / 2:.1f} mm 안에서 돌아요.",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 나사 찍기 프레스 조립 그림")


def draw_parts():
    C = K.D.C
    g = K.Fig(960, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 몸체(앞모습)
    g.at(150, 400, 2.6)
    fr = _front(frame_asm())
    g.printed(affinity.translate(fr, -X_AX, 0), 1.0)
    g.text(5, CT + 12, f"몸체 — 1개 (앞에서 본 모습, 두께 {frame_asm().bounding_box()[5]:.0f})", "s")
    bb = fr.bounds
    g.dimension(bb[0] - X_AX, CT + 5, bb[2] - X_AX, CT + 5, f"{bb[2] - bb[0]:.0f}", (0, -6))
    g.dimension(bb[2] - X_AX + 6, bb[1], bb[2] - X_AX + 6, bb[3], f"{bb[3] - bb[1]:.0f}", (16, 4))
    g.text(0, (N0 + N1) / 2, "너트 칸", "s")
    g.text(0, (G0 + G1) / 2 - 1, "안내 고리", "s")
    g.text(0, 18, "모루", "s")
    # 나사(옆모습, 세운 그대로)
    g.at(470, 400, 2.6)
    sp = K.D.man_plan(tf(screw_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    g.printed(sp, 1.0)
    g.dimension(-R_O, -6, R_O, -6, "지름 16", (0, 14))
    g.dimension(KNOB_R + 9, 0, KNOB_R + 9, L_S, f"{L_S:g}", (14, 4))
    g.text(0, L_S + HUB_H + 8, f"세 줄 나사 + 손잡이 팔 — 1개 (팔 끝 반지름 {KNOB_R:g})", "s")
    g.text(-R_O - 3, 36, f"한 바퀴 {LEAD:g} mm 나아감", "s", "end")
    g.text(-R_O - 3, 30, f"산 간격 {PITCH:g}, 비탈 {FLANK:g}도", "s", "end")
    g.text(HEAD_R + 2, 2, "머리", "s", "start")
    # 암나사 덩이(위에서 본 모습)
    g.at(760, 230, 3.0)
    npl = K.D.man_plan(nut_local())
    g.printed(npl, 1.0)
    g.dimension(-NUT_W / 2, -NUT_W / 2 - 4, NUT_W / 2, -NUT_W / 2 - 4, f"{NUT_W:g}", (0, 14))
    g.text(0, NUT_W / 2 + 4, f"암나사 덩이 — 1개 (높이 {NUT_H:g})", "s")
    # 누름 머리(앞모습 + 위 단면)
    g.at(720, 520, 3.0)
    rp = K.D.man_plan(tf(ram_local(), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]))
    g.printed(rp, 1.0)
    g.dimension(-RAM_S / 2, -4, RAM_S / 2, -4, f"{RAM_S:g}", (0, 14))
    g.dimension(RAM_S / 2 + 4, 0, RAM_S / 2 + 4, RAM_L, f"{RAM_L:g}", (14, 4))
    g.text(0, RAM_L + 5, "누름 머리 — 1개", "s")
    g.at(850, 520, 3.0)
    top = K.D.man_slice(tf(ram_local(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]), SL_FLOOR + 1.0)
    g.printed(affinity.translate(top, 0, RAM_L / 2), 1.0)
    g.text(0, RAM_L / 2 + RAM_S / 2 + 5, "홈 높이에서 자른 모습", "s")
    g.text(0, RAM_L / 2 - RAM_S / 2 - 7, "아래쪽 = 뒤", "s")
    y0 = 700
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm 꼬치 {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        "멈춤 고리는 쓰지 않아요. 더 살 것도 없어요.",
        "자른 꼬치 끝은 사포로 다듬고, 고정 꼬치는 뒤판 뒤에서 꼭 끼워요.",
    ])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 나사 찍기 프레스 부품 그림")


def draw_steps():
    a0 = 0.0
    sc = _scene(a0)
    fr = {k: _front(v) for k, v in sc.items()}
    base = box(-60, 5.5, 60, K.BASE_TOP)
    o1 = [base, fr["frame"]]
    o2 = o1 + [fr["nut"]]
    o3 = o2 + [fr["screw"]]
    o4 = o3 + [fr["ram"]]
    o5 = o4 + [fr["gate"]]
    o6 = o5 + [fr["knob"]]
    yb = y_tip(a0) + L_S + HUB_H
    fr9 = {k: _front(v) for k, v in _scene(-SWING).items()}
    o9 = [base] + [fr9[k] for k in ("frame", "nut", "screw", "ram", "gate", "knob")]
    yb9 = y_tip(-SWING) + L_S + HUB_H
    steps = [
        dict(cap=f"무대를 그대로 세워요. 꼬치를 {SK_PIN} mm 2개, {SK_GATE} mm 1개, {SK_KNOB} mm 1개로 잘라요.", old=[base]),
        dict(cap=f"몸체를 뒤판에 붙이고 뒤에서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 에 {SK_PIN} mm 꼬치를 밀어 넣어요.", new=[fr["frame"]], old=[base], sk=list(PIN_HOLES)),
        dict(cap="암나사 덩이를 위쪽 네모 칸에 앞에서 밀어 넣어요.", new=[fr["nut"]], old=o1, sk_old=list(PIN_HOLES)),
        dict(cap="나사를 위 구멍에 넣고 위에서 보아 시계 방향으로 돌려 내려보내요.", new=[fr["screw"]], old=o2, sk_old=list(PIN_HOLES),
             spin=[(X_AX, yb + 4, 24, 330, 200)]),
        dict(cap="누름 머리를 홈이 뒤로 가게 안내 고리에 앞에서 밀어 넣어 나사 머리에 걸어요.", new=[fr["ram"]], old=o3, sk_old=list(PIN_HOLES)),
        dict(cap="35 mm 꼬치를 안내 고리 왼쪽 구멍에서 가로로 끝까지 꽂아요.", new=[fr["gate"]], old=o4, sk_old=list(PIN_HOLES),
             arrows=[(GATE_X0 - 14, Y_GATE, GATE_X0 - 2, Y_GATE)]),
        dict(cap="30 mm 손잡이 꼬치를 손잡이 팔 끝 구멍에 꽂아요.", new=[fr["knob"]], old=o5, sk_old=list(PIN_HOLES)),
        dict(cap=f"손잡이를 위에서 보아 시계 방향으로 300도 돌리면 누름 머리가 {STROKE:g} mm 내려와 모루에 닿아요.", old=o6, sk_old=list(PIN_HOLES),
             spin=[(X_AX, yb + 4, 24, 330, 200)], arrows=[(X_AX + 14, ANVIL_Y1 + STROKE + 8, X_AX + 14, ANVIL_Y1 + 8)]),
        dict(cap="반대로 돌리면 40도쯤 헛돈 뒤 누름 머리가 올라와요. 위쪽 칸 밑에 닿으면 멈춰요.", old=o9, sk_old=list(PIN_HOLES),
             spin=[(X_AX, yb9 + 4, 24, 200, 330)], arrows=[(X_AX + 14, ANVIL_Y1 + 8, X_AX + 14, ANVIL_Y1 + STROKE + 8)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 나사 찍기 프레스 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("G", "P"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _overlap_all(a, ram_dy=0.0, extra=None):
    S = statics()
    M = movers(a, ram_dy)
    pcs = {**S, **M}
    if extra:
        pcs.update(extra)
    worst, where = 0.0, ""
    keys = list(pcs)
    for i, ka in enumerate(keys):
        for kb in keys[i + 1:]:
            if {ka, kb} <= set(S):            # 고정된 것끼리는 따로(아래)
                continue
            if {ka, kb} in ({"knob", "screw"},):
                continue
            v = ovl(pcs[ka], pcs[kb])
            if v > worst:
                worst, where = v, f"{NM.get(ka, ka)}·{NM.get(kb, kb)}"
    return worst, where


def _static_overlap():
    S = statics()
    worst, where = 0.0, ""
    keys = list(S)
    for i, ka in enumerate(keys):
        for kb in keys[i + 1:]:
            v = ovl(S[ka], S[kb])
            if v > worst:
                worst, where = v, f"{NM[ka]}·{NM[kb]}"
    return worst, where


def _lift_play():
    """누름 머리를 아래로 내려 나사 머리 원뿔이 턱에 닿는 거리(올라갈 때 헛움직임)"""
    sc = screw_asm(-150.0)
    lo, hi = 0.0, 3.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if ovl(sc, ram_asm(ram_bottom(-150.0) - mid)) > 1e-4:
            hi = mid
        else:
            lo = mid
    return lo


def _ram_turn_play():
    """누름 머리를 축 둘레로 돌려 안내 홈 옆면에 처음 닿는 각(도)"""
    fr = frame_asm()
    yb = ram_bottom(0.0)
    lo, hi = 0.0, 10.0
    for _ in range(14):
        mid = (lo + hi) / 2
        r = ram_local().rotate((0, mid, 0)).translate((X_AX, yb, ZA))
        if ovl(r, fr) > 1e-4:
            hi = mid
        else:
            lo = mid
    return lo


def _finger(a):
    """손가락(지름 16 mm 원기둥이 손잡이 꼬치 끝 15 mm 를 감싸고 끝에서 5 mm 더 나간 자리)"""
    zt = knob_tip_local()
    return _up(cyl(FINGER_D / 2, zt - FINGER_L, zt + 5.0, n=64).translate((KNOB_R, 0, 0)).rotate((0, 0, a)), y_tip(a))


def _grip(a):
    """손잡이 꼬치에서 손가락으로 쥐는 곳(끝 15 mm)"""
    zt = knob_tip_local()
    return _up(cyl(K.SKEWER_D / 2, zt - 15.0, zt, n=32).translate((KNOB_R, 0, 0)).rotate((0, 0, a)), y_tip(a))


def _assembly_row():
    """조립 순서를 실제 입체로: 넣는 부품을 넣는 쪽으로 물려 둔 자리마다 이미 있는 부품과 겹치는지"""
    S = statics()
    placed = {k: S[k] for k in ("board", "base", "frame", "pin0", "pin1")}
    worst = [0.0, ""]

    def test(label, m, skip=()):
        for kk, mb in placed.items():
            if kk in skip:
                continue
            v = ovl(m, mb)
            if v > worst[0]:
                worst[0], worst[1] = v, f"{label}·{NM.get(kk, kk)}"

    for d in (60.0, 30.0, 10.0, 3.0, 0.5, 0.0):
        test(f"암나사 덩이({d:g} mm 앞)", nut_asm().translate((0, 0, d)))
    placed["nut"] = S["nut"]
    # 나사: 위에서 내려오며 돌아 들어감(나선을 따라) — 두 바퀴 위부터 맨 위 자리까지
    for a in (1080.0, 900.0, 720.0, 540.0, 360.0, 240.0, 120.0, 60.0, 0.0):
        test(f"나사({a:g}도 더 위)", screw_asm(a))
        test(f"손잡이 팔({a:g}도 더 위)", knob_asm(a), skip=())
    placed["screw"] = screw_asm(0.0)
    for d in (50.0, 30.0, 15.0, 8.0, 3.0, 0.5, 0.0):
        test(f"누름 머리({d:g} mm 앞)", ram_asm(ram_bottom(0.0), dz=d))
    placed["ram"] = ram_asm(ram_bottom(0.0))
    for d in (30.0, 20.0, 10.0, 0.0):
        test(f"막이 꼬치({d:g} mm 왼쪽)", S["gate"].translate((-d, 0, 0)))
    return worst


def check():
    rows = []
    S = statics()
    fr = S["frame"]
    # 1. 꼬치 자리
    ok = all(K.name_of(*K.hole(h)) == h for h in PIN_HOLES)
    pin_in = all(ovl(S[f"pin{i}"], fr) < 1e-3 and fr.min_gap(S[f"pin{i}"], 2.0) < 0.2 for i in range(2))
    rows.append(K.row("고정 꼬치 자리가 뒤판 구멍 위, 몸체 구멍에 들어감", ok and pin_in,
                      f"{PIN_HOLES[0]}·{PIN_HOLES[1]}(몸체 다리 속 {PIN_Z1:g} mm 까지). 나사 축은 세로라 구멍과 상관없이 모델 자리 x = {X_AX:g} 그대로예요"))
    # 2. 나사산 모양(실제 입체)
    amin, amax, crest, gap = thread_profile()
    ncr = nut_crest()
    ok = amin >= 45.0 and crest >= 1.2 and ncr >= 1.2 and STARTS == M_STARTS
    rows.append(K.row("나사산: 세 줄 사다리꼴, 비탈 45도 이상(세워 뽑아도 서포트 없음), 산마루 1.2 mm 이상", ok,
                      f"실제 나사를 축 면으로 잘라 잰 비탈 각 {amin:.1f}~{amax:.1f}도(가로면에서), 나사 산마루 {crest:.2f} mm, 골 바닥 {gap:.2f} mm, "
                      f"암나사 산마루 {ncr:.2f} mm. 세 줄에 산 간격 {PITCH:g} 이라 한 바퀴 {LEAD:g} mm(모델 세 줄, {M_LEAD:g} mm). "
                      f"나사 지름 {2 * R_O:g}(모델 {M_SCREW_D:g}), 비스듬한 각 {math.degrees(math.atan(LEAD / (2 * math.pi * R_O))):.1f}도(모델 {math.degrees(math.atan(M_LEAD / (math.pi * M_SCREW_D))):.1f}도)"))
    # 3. 틈
    tp = thread_play()
    ax_side = min(tp["up"], tp["dn"])
    ok = 0.3 <= ax_side * math.cos(FLANK * DEG) * 1.0 + 1e-6 and min(tp["xp"], tp["xn"], tp["zp"]) >= 0.3 and ax_side * math.cos(FLANK * DEG) <= 0.45
    rows.append(K.row("나사산 틈(실제 나선 입체를 밀어 봄): 비탈에 수직 한쪽 0.3~0.4 mm, 옆으로 0.3 mm 밀어도 안 닿음", ok,
                      f"나사를 위로 {tp['up']:.2f}, 아래로 {tp['dn']:.2f} mm 밀면 닿아요(비탈에 수직으로 {tp['up'] * math.cos(FLANK * DEG):.2f}·{tp['dn'] * math.cos(FLANK * DEG):.2f} mm). "
                      f"옆으로는 {tp['xp']:.2f}·{tp['xn']:.2f}·{tp['zp']:.2f} mm 까지 안 닿아요. 산마루·골 틈 {RC:g} mm"))
    # 4. 나선 겹침(한 번 내려찍는 동안 + 들어오는 길)
    nut = S["nut"]
    worst_n = 0.0
    for a in A_LIST + [90.0, 200.0, 360.0]:
        worst_n = max(worst_n, ovl(screw_asm(a) ^ bx(-40, 40, N0 - 3, N1 + 3, -10, 80), nut))
    w_sh = 0.0
    for dx, dz in ((0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3)):
        for a in (0.0, -150.0, -300.0):
            w_sh = max(w_sh, ovl(screw_asm(a, dx=dx, dz=dz) ^ bx(-40, 40, N0 - 3, N1 + 3, -10, 80), nut))
    rows.append(K.row("나사와 암나사 덩이가 실제 나선 입체로 안 겹침(돌며 내려가는 14 자세, 옆으로 0.3 mm 비킨 12 자세)", worst_n <= 0.01 and w_sh <= 0.01,
                      f"가장 큰 겹침 {worst_n:.4f}·{w_sh:.4f} 세제곱밀리미터 — 나사가 a 도 돌면 {LEAD:g}·a/360 mm 내려가는 오른나사 길을 그대로 따라요"))
    # 5. 움직임
    # 실제 입체로: 손잡이 300도 자리에서 나사 머리를 홈 바닥에 얹은 누름 머리가 모루에 딱 닿는지(겹침 0, 0.1 mm 더 내리면 겹침),
    # 나사 머리가 홈 바닥에 딱 닿는지, 맨 위 자리(0도)에서 누름 머리를 모루까지 내려 잰 거리
    sc_dn, rm_dn = screw_asm(-SWING), ram_asm(ram_bottom(-SWING))
    t_anv = ovl(rm_dn, fr) < 1e-3 and ovl(rm_dn.translate((0, -0.1, 0)), fr) > 1e-3
    t_head = ovl(sc_dn, rm_dn) < 1e-3 and ovl(sc_dn.translate((0, -0.1, 0)), rm_dn) > 1e-3
    lo, hi = 0.0, 40.0
    rm_up = ram_asm(ram_bottom(0.0))
    for _ in range(18):
        mid = (lo + hi) / 2
        if ovl(rm_up.translate((0, -mid, 0)), fr) > 1e-3:
            hi = mid
        else:
            lo = mid
    st = lo
    rows.append(K.row("손잡이 300도에 누름 머리가 내려가는 거리, 끝에서 모루에 닿음(실제 입체를 내려 봄)", abs(st - STROKE) < 0.05 and t_anv and t_head,
                      f"맨 위 자리의 누름 머리를 모루에 닿을 때까지 내려 보면 {st:.2f} mm, 나사가 300도 돌며 내려가는 {STROKE:g} mm 와 같아요. 300도 자리에서 누름 머리는 모루 윗면({ANVIL_Y1:g})에, "
                      f"나사 머리는 홈 바닥에 겹침 없이 딱 닿아요. 모델은 300도에 {M_STROKE:g} mm(나사가 굵어 한 바퀴 거리가 커짐)"))
    eng_top = G1 - max(ram_bottom(0.0), G0)
    eng_dn = min(ram_bottom(-SWING) + RAM_L, G1) - G0
    over = C0 - (ram_bottom(0.0) + RAM_L)
    eng_over = G1 - (C0 - RAM_L)
    ok = ram_bottom(0.0) <= G0 and ram_bottom(-SWING) + RAM_L >= G1 and over > 0 and eng_over >= 8
    rows.append(K.row("누름 머리가 내내 안내 고리를 다 채우고, 너무 올려도 안 빠짐", ok,
                      f"안내 고리 높이 {G0:g}~{G1:g}: 맨 위에서 {eng_top:.0f} mm, 맨 아래에서 {eng_dn:.0f} mm 물려요. 맨 위에서 {over:.1f} mm 더 올리면 누름 머리 윗면이 너트 칸 바닥에 닿아 멈추고, "
                      f"그때도 안내 고리에 {eng_over:.1f} mm 물려 있어요. 나사산은 이 모든 자리에서 암나사 덩이 높이 전부에 물려요"
                      f"(나사산 높이 {y_tip(0.0) + THREAD_Z0 + 3:.0f}~{y_tip(-SWING) + L_S:.0f} 안에 덩이 {N0:g}~{N1:g})"))
    # 6. 돌지 않게 하는 이음 + 머리 걸림
    tpl = _ram_turn_play()
    lp = _lift_play()
    # 돌아간 누름 머리가 막이 꼬치에 닿지 않는지(실제 입체를 그 각만큼 돌려, 맨 위·맨 아래 자리에서)
    g_turn = max(ovl(ram_local().rotate((0, sgn * tpl, 0)).translate((X_AX, ram_bottom(a_), ZA)), S["gate"])
                 for sgn in (-1, 1) for a_ in (0.0, -SWING))
    lm = lost_motion(tp, lp)
    rows.append(K.row("누름 머리가 나사와 함께 돌지 않음(네모 기둥 + 네모 홈), 나사 머리가 홈 속에서 헛돌며 끌어 올림, 돌리는 방향을 바꿀 때 헛도는 각", tpl < 4.0 and 0.1 < lp < 1.5 and g_turn < 1e-3 and lm["deg"] < 60.0,
                      f"누름 머리를 돌려 보면 {tpl:.1f}도에서 안내 홈 옆면에 닿아 더 못 돌아요(그만큼 돌아도 막이 꼬치와 겹침 {g_turn:.4f}). 나사 끝 머리(원판 + 45도 원뿔)는 뒤로 트인 홈 속에서 겹치지 않고 돌고(아래 겹침 검사), "
                      f"거꾸로 돌리면 {lp:.2f} mm 헛움직인 뒤 원뿔이 턱에 걸려 누름 머리를 끌어 올려요. 홈이 뒤(안내 홈 벽 쪽)로 트였고 앞은 막이 꼬치가 막아 빠지지 않아요. "
                      f"돌리는 방향을 바꾸면 나사산 위아래 틈 {lm['d_thread']:.2f}, 암나사 덩이가 칸 속에서 오르내리는 틈 {lm['d_nut']:.2f}, 머리 홈 틈 {lm['d_head']:.2f} mm, 모두 {lm['d']:.2f} mm 만큼 "
                      f"누름 머리가 안 움직여요 — 손잡이로 {lm['deg']:.0f}도쯤 헛돌아요(학생 글에 적음)"))
    # 7. 겹침
    worst, where = 0.0, ""
    for a in A_LIST:
        for rd in (0.0, -lp):
            w, wh = _overlap_all(a, rd)
            if w > worst:
                worst, where = w, f"{wh} {a:g}도"
    ws, whs = _static_overlap()
    rows.append(K.row(f"부품 겹침 0(손잡이 {len(A_LIST)} 자세와 누름 머리가 얹힘·매달림 2 자세, 나사·누름 머리·손잡이 꼬치·몸체·암나사 덩이·꼬치·뒤판·바닥판)",
                      worst <= 0.01 and ws <= 0.01,
                      f"움직이는 것 가장 큰 겹침 {worst:.4f}{' (' + where + ')' if worst > 1e-4 else ''}, 고정된 것끼리 {ws:.4f}{' (' + whs + ')' if ws > 1e-4 else ''} 세제곱밀리미터. "
                      f"모루에 닿는 자리는 맞닿음(겹침 0)"))
    # 8. 기울어도
    tilt_s = (RC + 0.2) / NUT_H
    sc_t = screw_asm(-SWING)
    arm_l = screw_local() ^ cyl(40.0, L_S, L_S + HUB_H + 1.0)
    pad_gap = min(fr.min_gap(_up(arm_l.rotate((0, 0, a)), y_tip(a)), 10.0) for a in (0.0, -90.0, -180.0, -270.0, -SWING))
    rj = ram_jam()
    ok = pad_gap - tilt_s * (KNOB_R + PAD_R) >= 0.5
    rows.append(K.row("나사가 암나사 덩이 속에서 기울어도(틈 ÷ 덩이 높이) 손잡이 팔이 몸체에 안 닿고, 누름 머리가 기울어도 안 끼임", ok and rj[2] < 2 and rj[3] < 0.1,
                      f"나사 기울기 {math.degrees(tilt_s):.1f}도면 팔 끝이 {tilt_s * (KNOB_R + PAD_R):.2f} mm 내려가요. 팔·머리와 몸체 사이는 가장 가까울 때 {pad_gap:.1f} mm. "
                      f"누름 머리는 안내 고리 틈 {U_GAP:g} 의 두 배 ÷ 높이 {G1 - G0:g} 만큼만 기울어요"))
    # 9. 손잡이
    zmin = ZA - KNOB_R - K.SKEWER_D / 2
    zmax = ZA + KNOB_R + K.SKEWER_D / 2
    gmin, gwh, fhit = 1e9, "", 0.0
    pcs_st = dict(S)
    a_fing = [60.0 - 15.0 * k for k in range(25)]          # 맨 위 멈춤(+60도) ~ 모루(−300도): 한 바퀴 전부(15도 마다)
    for a in a_fing:
        M = movers(a)
        oth = {**pcs_st, "ram": M["ram"]}
        fg = _finger(a)
        for k_, m_ in oth.items():
            g_ = fg.min_gap(m_, 30.0)
            if g_ < gmin:
                gmin, gwh = g_, NM.get(k_, k_)
        fhit = max(fhit, ovl(fg, M["screw"]))               # 손잡이 팔(제 부품)과는 겹치지만 않으면 돼요
    eng = PAD_H
    arm_front = ZA + KNOB_R + PAD_R
    ok = KNOB_R >= 18 and zmax <= 60 and arm_front < BASE_FRONT and gmin >= FINGER_GAP and fhit <= 0.01 and eng >= 8
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 꼬치는 앞 60 mm 이내, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내 다른 부품·뒤판·바닥판에서 12 mm 이상", ok,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm, 쇠공 자리에 {eng:g} mm 물려요. 한 바퀴 도는 동안 꼬치는 뒤판 앞 {zmin:.1f}~{zmax:.1f} mm, 팔 끝은 {arm_front:.1f} mm(바닥판 앞 끝 {BASE_FRONT:g} 안)까지 와요. "
                      f"손가락 원기둥(끝에서 5 mm 더 나간 데까지)은 {len(a_fing)} 자세에서 다른 부품·뒤판·바닥판과 {gmin:.1f} mm 이상 떨어지고(가장 가까운 것: {gwh}), "
                      f"손잡이 팔과도 겹치지 않아요(겹침 {fhit:.3f})"))
    # 10. 힘
    fp = {mu: press_force(mu) for mu in (0.0,) + MU_LIST}
    mld = mu_lock_drive()
    msl = mu_self_lock()
    msh = mu_self_lock_head()
    ok = mld >= 1.4 * 0.5 and rj[0] >= 1.4 * 0.5 and rj[1] >= 1.4 * 0.5
    rows.append(K.row("힘: 손 10 뉴턴이 누르는 힘으로 커짐, 잠기기 시작하는 마찰 계수가 0.5 의 1.4 배 이상", ok,
                      f"손잡이 꼬치(축에서 {KNOB_R:g} mm)를 {HAND_N:g} 뉴턴으로 돌리면 누르는 힘은 마찰이 없을 때 {fp[0.0]:.0f} 뉴턴, 마찰 0.3 에서 {fp[0.3]:.0f}, 0.5 에서 {fp[0.5]:.0f} 뉴턴"
                      f"(비탈 마찰 + 나사 끝 머리 바닥 마찰). 돌려도 안 내려가기 시작하는 마찰 계수 {mld:.2f}. "
                      f"누름 머리: 머리 마찰 돌림힘을 네모 홈 옆면이 받아 생기는 마찰이 누르는 힘을 다 먹는 마찰 계수 {rj[0]:.2f}, 누르는 힘이 {rj[2]:.1f} mm 비켜 걸려 기울어 끼는 마찰 계수 {rj[1]:.1f}. "
                      f"찍은 뒤 손을 떼면: 누르는 힘이 나사를 거꾸로 돌리려 하는데, 나사산 마찰만으로는 마찰 계수 {msl:.2f}, 나사 끝 머리 바닥 마찰까지 치면 {msh:.2f} 보다 크면 버텨요. "
                      f"플라스틱끼리 마찰(0.3 안팎)이면 겨우 버티고, 연필심 가루를 발라 더 미끄러우면 조금 되돌아 풀릴 수 있어요 — 어느 쪽이든 고장은 아니라고 학생 글에 적었어요"))
    # 11. 나사 층 사이 응력
    sh = shaft_stress()
    rows.append(K.row(f"손잡이를 옆으로 {HAND_N:g} 뉴턴 밀 때 나사 층 사이 응력이 {LAYER_OK:g} 미만(제곱밀리미터당 뉴턴)", sh["sigma"] < LAYER_OK,
                      f"나사를 세워 뽑아 층이 나사를 가로질러요. 나사가 가장 올라간 자리에서 암나사 덩이 위끝부터 손잡이 팔까지 0.25 mm 마다 실제 입체를 잘라 보니 "
                      f"가장 아픈 곳은 나사 끝에서 {sh['z']:.1f} mm(굽힘 단면 계수 {sh['Z']:.0f} 세제곱밀리미터), 손잡이 꼬치 끝까지 {sh['arm']:.1f} mm 라서 응력 {sh['sigma']:.1f}"))
    ns = neck_stress()
    rows.append(K.row("거꾸로 끝까지 돌려 걸렸을 때(손 10 뉴턴, 마찰 없음): 나사 목 당김·턱 전단이 층 사이 한계 미만", ns["neck"] < LAYER_OK and ns["lip"] < LAYER_OK,
                      f"누름 머리 윗면이 너트 칸 바닥에 닿으면 손 힘이 나사를 {ns['F']:.0f} 뉴턴으로 당겨요. 나사 목의 가장 좁은 단면(실제 입체, 나사 끝에서 {ns['z']:.1f} mm, 넓이 {ns['amin']:.1f}) 응력 {ns['neck']:.1f}, "
                      f"누름 머리 턱(두께 {LIP_T:g}) 전단 {ns['lip']:.1f}(누름 머리는 눕혀 뽑아 턱이 층을 따라가요). 나사산은 암나사 덩이가 너트 칸 바닥을 눌러 받아요"))
    lsp = lip_spread()
    rows.append(K.row("맨 위에서 억지로 더 돌릴 때(손 10 뉴턴, 마찰 없음): 45도 원뿔이 턱을 옆으로 벌리는 응력, 누름 머리 윗면 누름",
                      lsp["s1"] < INLAYER_OK and lsp["s2"] < LAYER_OK and lsp["bear"] < LAYER_OK,
                      f"위 멈춤은 누름 머리 윗면이 너트 칸 바닥 밑면에 닿는 것이에요(닿는 넓이 {ram_top_contact():.0f} 제곱밀리미터, 누름 {lsp['bear']:.1f}). 그 뒤 {lsp['F']:.0f} 뉴턴으로 당기면 원뿔이 턱 양쪽을 반씩 옆으로 밀어요: "
                      f"홈 옆벽 굽힘 {lsp['s1']:.1f}(층을 따라감, 한계 {INLAYER_OK:g}), 턱 굽힘 {lsp['s2']:.1f}(층 사이, 한계 {LAYER_OK:g}) — 두 길이 굳기대로 나눠 받을 때. "
                      f"한 길이 혼자 다 받는다고 쳐도 {lsp['a1']:.1f}·{lsp['a2']:.1f}"))
    ast = arm_stress()
    rows.append(K.row("손잡이 팔(나사와 한 몸)에 손 10 뉴턴: 팔 뿌리·쇠공 자리 고리·구멍 둘레 살",
                      ast["root"]["sig"] < INLAYER_OK and ast["root"]["tau"] < LAYER_OK and ast["ring"] < LAYER_OK and ast["hoop"] < INLAYER_OK,
                      f"나사는 팔 윗면을 바닥에 두고 세워 뽑아 팔이 층을 따라 누워요. 팔 뿌리(허브 바깥 ~ 쇠공 자리, 실제 입체를 세로로 잘라 봄) 굽힘 {ast['root']['sig']:.1f}(층을 따라감), "
                      f"비틂 전단 {ast['root']['tau']:.1f}(층 사이). 꼬치가 구멍에서 {ast['a_out']:.0f} mm 내밀어 지레처럼 구멍 두 끝을 {ast['r_top']:.0f}·{ast['r_bot']:.0f} 뉴턴으로 눌러요: "
                      f"팔 밑으로 내려온 고리 층 사이 응력 {ast['ring']:.1f}, 구멍 둘레 살(두께 {ast['w']:.2f}) 당김 {ast['hoop']:.1f}"))
    # 12. 몸체·꼬치 응력
    F, fs = frame_stress()
    worst_f = max(s for _, _, s, _ in fs)
    ps = pin_stress()
    nut_tau = F / (math.pi * 2 * r_contact() * NUT_H * 0.5)
    ok = worst_f < INLAYER_OK and ps["tau"] < 5.0 and nut_tau < LAYER_OK
    rows.append(K.row("찍는 반력과 손 힘을 받을 때 몸체·고정 꼬치 응력(손 10 뉴턴이 나사로 커진 힘 전체)", ok,
                      f"누르는 힘 {F:.0f} 뉴턴(마찰 없음)은 너트 칸을 위로, 모루를 아래로 밀어 거위목 틀 속에서 닫혀요. 실제 몸체를 잘라 잰 응력: "
                      + ", ".join(f"{a_} {b_} {c_:.1f}" for a_, b_, c_, _ in fs)
                      + f" (몸체는 뒤판 쪽 면을 바닥에 뽑아 이 응력이 모두 층을 따라가요, 한계 {INLAYER_OK:g}). 암나사 산 뿌리 전단 {nut_tau:.2f}. "
                      f"고정 꼬치 {PIN_HOLES[0]}·{PIN_HOLES[1]} 는 찍는 힘을 받지 않고, 손 {HAND_N:g} 뉴턴을 손잡이 끝(높이 {ps['ytop']:.0f})에 옆으로 밀 때 "
                      f"가로 {ps['fx']:.1f}, 앞으로 {ps['fz']:.1f}, 돌림 {ps['ft']:.1f} 뉴턴 — 꼬치 전단 {ps['tau']:.2f}, 몸체 구멍 누름 {ps['bear']:.2f}"))
    # 13. 조립 순서
    wa = _assembly_row()
    # 나사가 꿰인 뒤 암나사 덩이가 앞으로 얼마나 움직일 수 있나(실제 입체: 덩이를 앞으로 밀어 나사에 닿는 거리), 찍는 반력을 천장에 전하는 넓이
    sc0 = screw_asm(0.0)
    lo, hi = 0.0, 6.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if ovl(nut_asm().translate((0, 0, mid)), sc0) > 1e-3:
            hi = mid
        else:
            lo = mid
    nut_fwd = lo
    ceil_a = slice_y(nut_asm(), N1 - 0.05).intersection(slice_y(fr, POCKET_Y1 + 0.05)).area
    rows.append(K.row("조립 순서(실제 입체로): 몸체·고정 꼬치, 암나사 덩이(앞에서), 나사(위에서 돌려 넣음), 누름 머리(앞에서), 막이 꼬치(왼쪽에서) 차례. 나사가 꿰인 암나사 덩이는 안 빠짐",
                      wa[0] < 1e-3 and nut_fwd < 3.0 and ceil_a > 100.0,
                      f"부품마다 넣는 쪽으로 물려 둔 자리에서 이미 있는 부품과 가장 큰 겹침 {wa[0]:.4f} 세제곱밀리미터" + (f" ({wa[1]})" if wa[0] >= 1e-4 else "")
                      + f". 나사는 암나사 덩이를 지날 때 나선을 따라 돌며 들어가요. 나사가 꿰인 뒤 덩이는 앞으로 {nut_fwd:.2f} mm 만 밀리고 나사에 걸려 안 빠져요. "
                      f"덩이는 칸 속에서 옆·뒤 {POCKET_G:g}, 위아래 {POCKET_Y1 - N1:.1f} mm 놀아요. 찍을 때 덩이는 위로 밀려 칸 천장에 {ceil_a:.0f} 제곱밀리미터로 닿아요"))
    # 14. 쌓기·높이
    hub_gap = y_tip(-SWING) + L_S - CT
    pad_bot = y_tip(-SWING) + L_S + HUB_H - PAD_H - CT
    ok = hub_gap >= 0.5 and pad_bot >= 0.5 and Z_GATE - K.SKEWER_D / 2 - (ZA + RAM_S / 2) > 0.1
    rows.append(K.row("높이·앞뒤 쌓기: 손잡이 팔이 몸체 위로 지나감, 막이 꼬치가 누름 머리 앞", ok,
                      f"맨 아래에서 손잡이 팔 아랫면과 몸체 윗면 사이 {hub_gap:.1f} mm, 쇠공 아랫면 {pad_bot:.1f} mm. 막이 꼬치와 누름 머리 앞면 사이 {Z_GATE - K.SKEWER_D / 2 - (ZA + RAM_S / 2):.2f} mm"))
    # 15. 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    gate_l = (GUIDE_X0 + PRONG_W) - GATE_X0
    gate_r = GATE_X0 + SK_GATE - (X_AX + U_HALF)
    ok = lens_ok and PIN_Z1 >= 8 and gate_r >= 8 and GATE_X0 < GUIDE_X0
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·물림", ok,
                      f"고정 꼬치 {SK_PIN} mm: 뒤판 뒤로 2 mm, 몸체 속 {PIN_Z1:g} mm. 막이 꼬치 {SK_GATE} mm: 왼쪽 갈래 {PRONG_W:g} mm 와 오른쪽 몸체 속 {gate_r:.1f} mm 에 끼고 왼쪽으로 {GUIDE_X0 - GATE_X0:g} mm 나와 잡아 뺄 수 있어요. "
                      f"뒤판 앞으로 내민 꼬치는 없어요(가장 긴 외팔 0)"))
    # 16. 살 두께
    walls = {}
    sl = slice_y(fr, (N0 + N1) / 2)
    walls["너트 칸 옆벽"] = (CAGE_X[1] - CAGE_X[0] - NUT_W - 2 * POCKET_G) / 2
    walls["너트 칸 뒷벽(터널 앞)"] = (ZA - NUT_W / 2 - POCKET_G) - (TUN_Z1 + (NUT_H - 2.0) / 2)
    walls["위 팔 창 둘레"] = min(ARM_WIN[0] - CAGE_X[1], LEG_X[0] - ARM_WIN[1], ARM_WIN[2] - ARM_Y0, CT - ARM_WIN[3])
    walls["천장·바닥"] = min(CEIL_T, FLOOR_T)
    walls["나사 구멍 앞 꼭지 ~ 앞면"] = CAGE_Z1 - (ZA + SCREW_HOLE_R * math.sqrt(2))
    walls["안내 왼쪽 갈래"] = PRONG_W
    walls["막이 구멍 둘레"] = min((G1 - G0 - K.FIT_D) / 2, GUIDE_Z1 - (Z_GATE + K.FIT_D / 2 * math.sqrt(2)))
    walls["다리 창 옆"] = min(WIN[0] - LEG_X[0], LEG_X[1] - WIN[1])
    hx = K.hole(PIN_HOLES[0])[0]
    walls["고정 꼬치 구멍 ~ 다리 옆"] = min(hx - K.FIT_D / 2 - LEG_X[0], LEG_X[1] - hx - K.FIT_D / 2, WIN[2] - K.hole(PIN_HOLES[0])[1] - K.FIT_D / 2, K.hole(PIN_HOLES[1])[1] - K.FIT_D / 2 - WIN[3])
    walls["쇠공 구멍 둘레"] = PAD_R - K.FIT_D / 2
    walls["누름 머리 홈 옆"] = RAM_S / 2 - HEAD_R - SL_G
    walls["암나사 덩이 벽"] = NUT_W / 2 - R_NR
    walls["나사 목 지름"] = 2 * NECK_R
    wmin = min(walls.values())
    thin = {p["label"].split("(")[0]: thin_spots(p["make"]()) for p in PARTS}
    t_worst = max(v[0] for v in thin.values())
    rows.append(K.row("살 두께 2 mm 이상(치수로 셈 + 실제 출력 입체를 0.4 mm 층마다 잘라 지름 2 mm 원이 못 지나가는 곳 찾기)", wmin >= K.MIN_WALL and t_worst <= 1e-9,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items())
                      + ". 층마다 자른 단면에서 2 mm 보다 가는 살: " + ", ".join(f"{k} {v[0]:.1f} 제곱밀리미터" for k, v in thin.items())))
    # 17. 출력
    rep, ok_ov, ok_wt = [], True, True
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        wt = _watertight(m)
        pieces = len(m.decompose())
        bbx = m.bounding_box()
        rep.append(f"{p['label'].split('(')[0]} 공중 {area:.1f} 제곱밀리미터, {'물샐틈없음' if wt else '구멍 있음'}, 높이 {bbx[5] - bbx[2]:.0f}")
        ok_ov &= area < 3.0 and pieces == 1 and abs(bbx[2]) < 1e-6
        ok_wt &= wt
    rows.append(K.row("출력: 서포트 없이 뽑힘(층마다 아래층보다 45도 넘게 나간 곳 없음), STL 이 물샐틈없음", ok_ov and ok_wt, "; ".join(rep)))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = statics()
    a0 = 0.0
    return dict(
        turn=0,
        view=dict(az=-32, el=18, zoom=1.5),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1],
                 add=[dict(kind="print", file="105-frame.stl", solid=S["frame"]),
                      dict(kind="skewer", len=SK_PIN, at=PIN_HOLES[0], solid=S["pin0"]),
                      dict(kind="skewer", len=SK_PIN, at=PIN_HOLES[1], solid=S["pin1"])]),
            dict(text=STEP_TEXT[2], add=[dict(kind="print", file="105-nut.stl", solid=S["nut"])]),
            dict(text=STEP_TEXT[3], add=[dict(kind="print", file="105-screw.stl", solid=screw_asm(a0))]),
            dict(text=STEP_TEXT[4], add=[dict(kind="print", file="105-ram.stl", solid=ram_asm(ram_bottom(a0)))]),
            dict(text=STEP_TEXT[5], add=[dict(kind="skewer", len=SK_GATE, solid=S["gate"])]),
            dict(text=STEP_TEXT[6], add=[dict(kind="skewer", len=SK_KNOB, solid=knob_asm(a0))]),
            dict(text=STEP_TEXT[7], add=[]),
            dict(text=STEP_TEXT[8], add=[]),
        ])
